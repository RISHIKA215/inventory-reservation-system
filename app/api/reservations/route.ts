import { NextResponse } from 'next/server';
import { createReservation } from '@/lib/reservation';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { productId, warehouseId, quantity } = body;

    if (!productId || !warehouseId) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'productId and warehouseId are required' },
        { status: 400 }
      );
    }

    const qty = quantity ? parseInt(quantity, 10) : 1;
    if (isNaN(qty) || qty <= 0) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'quantity must be a positive integer' },
        { status: 400 }
      );
    }

    const reservation = await createReservation(productId, warehouseId, qty);
    return NextResponse.json(reservation, { status: 201 });
  } catch (error: any) {
    console.error('Error creating reservation:', error);

    if (error.message === 'INSUFFICIENT_STOCK') {
      return NextResponse.json(
        { error: 'Conflict', message: 'The requested quantity is no longer available in this warehouse.' },
        { status: 409 }
      );
    }

    if (error.message === 'INVENTORY_NOT_FOUND') {
      return NextResponse.json(
        { error: 'Not Found', message: 'The product is not allocated to the specified warehouse.' },
        { status: 404 }
      );
    }

    if (error.message === 'INVALID_QUANTITY') {
      return NextResponse.json(
        { error: 'Bad Request', message: 'Invalid reservation quantity.' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Internal Server Error', message: error.message },
      { status: 500 }
    );
  }
}
