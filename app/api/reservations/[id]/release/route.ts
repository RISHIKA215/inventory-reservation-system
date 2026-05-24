import { NextResponse } from 'next/server';
import { releaseReservation } from '@/lib/reservation';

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

    const reservation = await releaseReservation(id);
    return NextResponse.json(reservation);
  } catch (error: any) {
    console.error(`Error releasing reservation:`, error);

    if (error.message === 'RESERVATION_NOT_FOUND') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Reservation not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Internal Server Error', message: error.message },
      { status: 500 }
    );
  }
}
