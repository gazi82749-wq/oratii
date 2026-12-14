import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  return NextResponse.json(
    {
      disabled: true,
      message: 'Oratii is now completely free. All features are unlocked with no credit limits.',
    },
    { status: 410 }
  );
}
