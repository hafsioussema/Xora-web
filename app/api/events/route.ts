import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const response = await fetch(
            'https://nftgenapi.chaingpt.org/api/event/public?sortBy=createdAt&sortOrder=desc&limit=100&pageNo=1',
            {
                headers: {
                    'Accept': 'application/json',
                },
                next: { revalidate: 300 }, // Cache for 5 minutes
            }
        );

        if (!response.ok) {
            throw new Error(`ChainGPT API returned ${response.status}`);
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error: any) {
        console.error('Events proxy error:', error?.message);
        return NextResponse.json(
            { error: 'Failed to fetch events', data: null },
            { status: 502 }
        );
    }
}
