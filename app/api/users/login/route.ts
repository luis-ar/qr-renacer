import { odooAuthenticate } from "@/utils/odoo";
import { type NextRequest, NextResponse } from "next/server";

export async function POST() {
  try {
    const auth = await odooAuthenticate();
    const URL = process.env.NEXT_PUBLIC_ODOO_GENERAL || "";
    const PASSWORD = process.env.NEXT_PUBLIC_PASSWORD_ODOO;

    const jsonSummary = {
      jsonrpc: "2.0",
      method: "call",
      params: {
        service: "object",
        method: "execute_kw",
        args: [
          "renasur_test",
          auth.uid,
          PASSWORD,
          "hr.employee",
          "search_read",
          [[]],
          {
            fields: [
              "id",
              "name",
              "work_email",
              "work_phone",
              "identification_id",
              "image_128",
            ],
            limit: 20,
          },
        ],
      },
      id: 2,
    };
    const response = await fetch(`${URL}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: auth.sid || "",
      },
      body: JSON.stringify(jsonSummary),
    });
    const data = await response.json();
    console.log("Data:", data);

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Error in presign route:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
