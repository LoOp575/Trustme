import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json(
    { status: "ok", service: "trustme" },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
