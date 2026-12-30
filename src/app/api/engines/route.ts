import { NextResponse } from "next/server";
import { getAvailableEngines } from "@/lib/llm-adapter";

export async function GET() {
  return NextResponse.json(getAvailableEngines());
}
