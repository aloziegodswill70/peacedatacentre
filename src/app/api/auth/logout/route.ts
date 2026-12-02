import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";

export async function POST() {
  try {
    await destroySession();

    return NextResponse.json({
      success: true,
      message: "You have been logged out.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to complete logout." },
      { status: 500 },
    );
  }
}
