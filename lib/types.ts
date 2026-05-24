import { Product, Warehouse, Inventory, Reservation } from '@prisma/client';

export interface InventoryWithWarehouse extends Inventory {
  warehouse: Warehouse;
}

export interface ProductWithInventory extends Product {
  inventories: InventoryWithWarehouse[];
  activeReservationsCount: number;
}

export interface WarehouseWithInventory extends Warehouse {
  inventories: Inventory[];
}

export interface ReservationWithDetails extends Reservation {
  product: Product;
  warehouse: Warehouse;
}

export interface ProductInventoryResponse {
  id: string;
  name: string;
  description: string | null;
  sku: string;
  price: number;
  inventories: {
    warehouseId: string;
    warehouseName: string;
    physicalQuantity: number;
    reservedQuantity: number;
    availableQuantity: number;
  }[];
}
