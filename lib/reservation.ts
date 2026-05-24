import prisma from './db';
import { ReservationStatus } from '@prisma/client';
import { ProductInventoryResponse, ReservationWithDetails } from './types';

/**
 * Releases all expired PENDING reservations.
 * Changes status from PENDING to RELEASED.
 */
export async function releaseExpiredReservations(): Promise<number> {
  const now = new Date();
  const result = await prisma.reservation.updateMany({
    where: {
      status: ReservationStatus.PENDING,
      expiresAt: { lt: now },
    },
    data: {
      status: ReservationStatus.RELEASED,
    },
  });
  return result.count;
}

/**
 * Fetches all products, their physical inventory across warehouses, 
 * and computes currently reserved and available stock counts.
 */
export async function getProductsWithInventory(): Promise<ProductInventoryResponse[]> {
  // Clean up expired reservations first so counts are accurate
  await releaseExpiredReservations();

  const products = await prisma.product.findMany({
    include: {
      inventories: {
        include: {
          warehouse: true,
        },
      },
      reservations: {
        where: {
          OR: [
            { status: ReservationStatus.CONFIRMED },
            { status: ReservationStatus.PENDING, expiresAt: { gt: new Date() } },
          ],
        },
      },
    },
    orderBy: {
      name: 'asc',
    },
  });

  return products.map((product) => ({
    id: product.id,
    name: product.name,
    description: product.description,
    sku: product.sku,
    price: product.price,
    inventories: product.inventories.map((inv) => {
      // Find active reservations for this product in this warehouse
      const activeReservations = product.reservations.filter(
        (res) => res.warehouseId === inv.warehouseId
      );
      const reservedQuantity = activeReservations.reduce((sum, res) => sum + res.quantity, 0);
      const availableQuantity = Math.max(0, inv.quantity - reservedQuantity);

      return {
        warehouseId: inv.warehouseId,
        warehouseName: inv.warehouse.name,
        physicalQuantity: inv.quantity,
        reservedQuantity,
        availableQuantity,
      };
    }),
  }));
}

/**
 * Creates a PENDING reservation for a product in a warehouse.
 * Uses PostgreSQL raw SELECT ... FOR UPDATE within an interactive transaction
 * to prevent race conditions when reserving the last stock units.
 */
export async function createReservation(
  productId: string,
  warehouseId: string,
  quantity: number = 1
): Promise<ReservationWithDetails> {
  if (quantity <= 0) {
    throw new Error('INVALID_QUANTITY');
  }

  // Clean up expired reservations first
  await releaseExpiredReservations();

  return await prisma.$transaction(async (tx) => {
    // 1. Lock the inventory row using SELECT ... FOR UPDATE
    // This blocks concurrent transactions attempting to reserve/modify the same inventory
    const inventories = await tx.$queryRaw<any[]>`
      SELECT * FROM "Inventory"
      WHERE "productId" = ${productId} AND "warehouseId" = ${warehouseId}
      FOR UPDATE
    `;

    if (!inventories || inventories.length === 0) {
      throw new Error('INVENTORY_NOT_FOUND');
    }

    const inventory = inventories[0];
    const physicalStock = inventory.quantity;

    // 2. Calculate active reservations for this inventory item
    const activeReservations = await tx.reservation.findMany({
      where: {
        productId,
        warehouseId,
        OR: [
          { status: ReservationStatus.CONFIRMED },
          { status: ReservationStatus.PENDING, expiresAt: { gt: new Date() } },
        ],
      },
    });

    const reservedQuantity = activeReservations.reduce((sum, res) => sum + res.quantity, 0);
    const availableStock = physicalStock - reservedQuantity;

    // 3. Verify availability
    if (availableStock < quantity) {
      throw new Error('INSUFFICIENT_STOCK');
    }

    // 4. Create the PENDING reservation
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry
    const reservation = await tx.reservation.create({
      data: {
        productId,
        warehouseId,
        quantity,
        status: ReservationStatus.PENDING,
        expiresAt,
      },
      include: {
        product: true,
        warehouse: true,
      },
    });

    return reservation;
  }, {
    // Set a timeout to prevent deadlocks from waiting indefinitely
    timeout: 10000,
  });
}

/**
 * Confirms a pending reservation, locking its stock permanently.
 * Rejects with 410 (expired/released) if the reservation has passed its expiry.
 */
export async function confirmReservation(reservationId: string): Promise<ReservationWithDetails> {
  return await prisma.$transaction(async (tx) => {
    // 1. Fetch reservation
    const reservation = await tx.reservation.findUnique({
      where: { id: reservationId },
    });

    if (!reservation) {
      throw new Error('RESERVATION_NOT_FOUND');
    }

    if (reservation.status === ReservationStatus.CONFIRMED) {
      // Already confirmed, return with details
      const details = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: { product: true, warehouse: true },
      });
      return details!;
    }

    if (reservation.status === ReservationStatus.RELEASED) {
      throw new Error('RESERVATION_RELEASED');
    }

    // Check if expired
    if (new Date() > reservation.expiresAt) {
      // Mark as RELEASED
      await tx.reservation.update({
        where: { id: reservationId },
        data: { status: ReservationStatus.RELEASED },
      });
      throw new Error('RESERVATION_EXPIRED');
    }

    // 2. Lock the inventory row to serialize status transitions
    await tx.$queryRaw`
      SELECT * FROM "Inventory"
      WHERE "productId" = ${reservation.productId} AND "warehouseId" = ${reservation.warehouseId}
      FOR UPDATE
    `;

    // 3. Update reservation status to CONFIRMED
    const updatedReservation = await tx.reservation.update({
      where: { id: reservationId },
      data: {
        status: ReservationStatus.CONFIRMED,
      },
      include: {
        product: true,
        warehouse: true,
      },
    });

    return updatedReservation;
  });
}

/**
 * Releases a pending or confirmed reservation manually.
 */
export async function releaseReservation(reservationId: string): Promise<ReservationWithDetails> {
  return await prisma.$transaction(async (tx) => {
    const reservation = await tx.reservation.findUnique({
      where: { id: reservationId },
    });

    if (!reservation) {
      throw new Error('RESERVATION_NOT_FOUND');
    }

    if (reservation.status === ReservationStatus.RELEASED) {
      const details = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: { product: true, warehouse: true },
      });
      return details!;
    }

    // Lock the inventory row
    await tx.$queryRaw`
      SELECT * FROM "Inventory"
      WHERE "productId" = ${reservation.productId} AND "warehouseId" = ${reservation.warehouseId}
      FOR UPDATE
    `;

    const updatedReservation = await tx.reservation.update({
      where: { id: reservationId },
      data: {
        status: ReservationStatus.RELEASED,
      },
      include: {
        product: true,
        warehouse: true,
      },
    });

    return updatedReservation;
  });
}
