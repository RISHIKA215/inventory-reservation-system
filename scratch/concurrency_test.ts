import axios from 'axios';

// Configuration
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const CONCURRENT_REQUESTS = 5;

interface ProductInventory {
  id: string;
  name: string;
  inventories: {
    warehouseId: string;
    warehouseName: string;
    availableQuantity: number;
  }[];
}

async function runConcurrencyTest() {
  console.log('=== Starting Concurrency Safety Test ===');
  console.log(`Connecting to server at ${BASE_URL}...`);

  try {
    // 1. Fetch products to find the mouse in East Coast Hub (stock = 1)
    const productsRes = await axios.get<ProductInventory[]>(`${BASE_URL}/api/products`);
    const mouseProduct = productsRes.data.find(p => p.name.includes('Optical Mouse'));
    
    if (!mouseProduct) {
      console.error('ERROR: Could not find "Ergonomic Optical Mouse" in catalog. Has the database been seeded?');
      process.exit(1);
    }

    const eastCoastInv = mouseProduct.inventories.find(inv => inv.warehouseName.includes('East Coast'));
    if (!eastCoastInv) {
      console.error('ERROR: Could not find "East Coast Hub" inventory for the mouse.');
      process.exit(1);
    }

    console.log(`\nTarget Product: "${mouseProduct.name}" (ID: ${mouseProduct.id})`);
    console.log(`Target Warehouse: "${eastCoastInv.warehouseName}" (ID: ${eastCoastInv.warehouseId})`);
    console.log(`Current Available Stock: ${eastCoastInv.availableQuantity}`);

    if (eastCoastInv.availableQuantity !== 1) {
      console.warn(`WARNING: Stock is ${eastCoastInv.availableQuantity}, but should be 1 to test reserving the "last unit".`);
      console.warn('Please run the seed script to reset stock levels: npm run seed');
    }

    // 2. Fire concurrent reservation requests
    console.log(`\nFiring ${CONCURRENT_REQUESTS} concurrent reservation requests...`);
    const payload = {
      productId: mouseProduct.id,
      warehouseId: eastCoastInv.warehouseId,
      quantity: 1
    };

    const promises = Array.from({ length: CONCURRENT_REQUESTS }).map(async (_, index) => {
      try {
        const response = await axios.post(`${BASE_URL}/api/reservations`, payload);
        return {
          index,
          success: true,
          status: response.status,
          data: response.data
        };
      } catch (error: any) {
        return {
          index,
          success: false,
          status: error.response?.status || 'network_error',
          error: error.response?.data || error.message
        };
      }
    });

    const results = await Promise.all(promises);

    // 3. Analyze results
    console.log('\n=== Request Results ===');
    let successCount = 0;
    let conflictCount = 0;
    let otherCount = 0;

    results.forEach(res => {
      if (res.success) {
        successCount++;
        console.log(`Request #${res.index}: SUCCESS (Status ${res.status}) - Reserved ID: ${res.data.id}`);
      } else {
        if (res.status === 409) {
          conflictCount++;
          console.log(`Request #${res.index}: CONFLICT (Status 409) - Stock unavailable`);
        } else {
          otherCount++;
          console.error(`Request #${res.index}: FAILED (Status ${res.status}) - ${JSON.stringify(res.error)}`);
        }
      }
    });

    console.log('\n=== Summary ===');
    console.log(`Total Requests: ${CONCURRENT_REQUESTS}`);
    console.log(`Successful Reservations (201): ${successCount}`);
    console.log(`Conflict Denials (409): ${conflictCount}`);
    console.log(`Other Failures: ${otherCount}`);

    // Assert safety
    if (successCount === 1 && conflictCount === (CONCURRENT_REQUESTS - 1)) {
      console.log('\n✅ TEST PASSED: Concurrency safety verified successfully!');
      console.log('Exactly one reservation succeeded. All other requests were rejected with 409 Conflict.');
    } else {
      console.error('\n❌ TEST FAILED: Concurrency safety issue detected!');
      if (successCount > 1) {
        console.error(`Oversell error: ${successCount} requests succeeded, but only 1 unit was available!`);
      } else if (successCount === 0) {
        console.error('No requests succeeded. Check server logs.');
      } else {
        console.error('Unexpected distribution of success/failure.');
      }
      process.exit(1);
    }

  } catch (err: any) {
    console.error('Error during test execution:', err.message);
    process.exit(1);
  }
}

runConcurrencyTest();
