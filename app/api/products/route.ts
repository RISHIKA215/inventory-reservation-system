import { NextResponse } from 'next/server';
import { getProductsWithInventory } from '@/lib/reservation';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const products = await getProductsWithInventory();
    return NextResponse.json(products);
  } catch (error: any) {
    console.error('Error fetching products:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: error.message },
      { status: 500 }
    );
  }
}
