import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  return NextResponse.json(
    {
      disabled: true,
      message: 'Oratii is now completely free. No payment verification is required.',
    },
    { status: 410 }
  );
}
