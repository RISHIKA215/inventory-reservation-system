import { NextResponse } from 'next/server';
import { releaseExpiredReservations } from '@/lib/reservation';

export async function POST() {
  try {
    const releasedCount = await releaseExpiredReservations();
    return NextResponse.json({ 
      success: true, 
      message: `Released ${releasedCount} expired reservations.` 
    });
  } catch (error: any) {
    console.error('Error cleaning reservations:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: error.message },
      { status: 500 }
    );
  }
}
