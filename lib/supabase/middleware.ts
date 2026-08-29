import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
    // Simply pass the request through; Firebase handles session state securely client-side
    return NextResponse.next({
        request: {
            headers: request.headers
        }
    });
}
