import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Cleaning existing data...');
  // Delete in dependency order
  await prisma.reservation.deleteMany({});
  await prisma.inventory.deleteMany({});
  await prisma.product.deleteMany({});
  await prisma.warehouse.deleteMany({});

  console.log('Seeding warehouses...');
  const whEast = await prisma.warehouse.create({
    data: {
      name: 'East Coast Hub',
      location: 'New York, NY',
    },
  });

  const whWest = await prisma.warehouse.create({
    data: {
      name: 'West Coast Hub',
      location: 'Los Angeles, CA',
    },
  });

  console.log('Seeding products...');
  const prodKeyboard = await prisma.product.create({
    data: {
      name: 'Premium Wireless Keyboard',
      description: 'Tactile mechanical switch keyboard with backlit keys and multi-device connection.',
      sku: 'KEY-WIRELESS-001',
      price: 129.99,
    },
  });

  const prodMouse = await prisma.product.create({
    data: {
      name: 'Ergonomic Optical Mouse',
      description: 'Precision vertical mouse designed to reduce wrist strain and improve productivity.',
      sku: 'MSE-ERGO-002',
      price: 79.50,
    },
  });

  const prodMonitor = await prisma.product.create({
    data: {
      name: 'UltraWide 34" Gaming Monitor',
      description: '34-inch curved WQHD display with 144Hz refresh rate and immersive visual experience.',
      sku: 'MON-34UW-003',
      price: 499.00,
    },
  });

  console.log('Seeding inventory levels...');
  // Keyboard inventory
  await prisma.inventory.create({
    data: {
      productId: prodKeyboard.id,
      warehouseId: whEast.id,
      quantity: 10,
    },
  });
  await prisma.inventory.create({
    data: {
      productId: prodKeyboard.id,
      warehouseId: whWest.id,
      quantity: 5,
    },
  });

  // Mouse inventory (East Coast has exactly 1 unit left for testing concurrency)
  await prisma.inventory.create({
    data: {
      productId: prodMouse.id,
      warehouseId: whEast.id,
      quantity: 1, // Only 1 left!
    },
  });
  await prisma.inventory.create({
    data: {
      productId: prodMouse.id,
      warehouseId: whWest.id,
      quantity: 2,
    },
  });

  // Monitor inventory
  await prisma.inventory.create({
    data: {
      productId: prodMonitor.id,
      warehouseId: whEast.id,
      quantity: 15,
    },
  });
  await prisma.inventory.create({
    data: {
      productId: prodMonitor.id,
      warehouseId: whWest.id,
      quantity: 12,
    },
  });

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
