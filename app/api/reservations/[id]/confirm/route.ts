import { NextResponse } from 'next/server';
import { confirmReservation } from '@/lib/reservation';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'Reservation ID is required' },
        { status: 400 }
      );
    }

    const reservation = await confirmReservation(id);
    return NextResponse.json(reservation);
  } catch (error: any) {
    console.error(`Error confirming reservation ${error.message}:`, error);

    if (error.message === 'RESERVATION_EXPIRED' || error.message === 'RESERVATION_RELEASED') {
      return NextResponse.json(
        { error: 'Gone', message: 'This reservation has expired or been cancelled. Holds are kept for 10 minutes.' },
        { status: 410 }
      );
    }

    if (error.message === 'RESERVATION_NOT_FOUND') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Reservation not found.' },
        { status: 404 }
      );
    }

    if (error.message === 'INVENTORY_NOT_FOUND') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Inventory record not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Internal Server Error', message: error.message },
      { status: 500 }
    );
  }
}
