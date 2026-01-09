import { odooAuthenticate } from "@/utils/odoo";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    // 1. Obtener parámetros del frontend
    const { userId, allHistory } = await req.json();
    const today = new Date().toISOString().split("T")[0];

    // 2. Autenticación dinámica
    const auth = await odooAuthenticate();

    // 3. Variables de entorno
    const URL = process.env.NEXT_PUBLIC_ODOO_GENERAL; // https://renasur.odooperuerp.com/jsonrpc
    const DB = "renasur_test";
    const PASSWORD = process.env.NEXT_PUBLIC_PASSWORD_ODOO;

    if (!URL || !PASSWORD) {
      throw new Error(
        "Configuración de Odoo (URL/Password) no encontrada en el .env"
      );
    }

    // 4. Construcción del dominio (Filtros de Odoo)
    const domain: any[] = [["employee_id", "=", Number(userId)]];

    if (!allHistory) {
      // Filtrar solo los registros de hoy si no se solicita todo el historial
      domain.push(["check_in", ">=", `${today} 00:00:00`]);
      domain.push(["check_in", "<=", `${today} 23:59:59`]);
    }

    // 5. Estructura JSON-RPC para search_read
    const jsonSummary = {
      jsonrpc: "2.0",
      method: "call",
      params: {
        service: "object",
        method: "execute_kw",
        args: [
          DB,
          auth.uid, // UID dinámico
          PASSWORD, // Password del .env
          "hr.attendance", // Modelo de Asistencias
          "search_read", // Método
          [domain], // Filtros aplicados
          {
            fields: [
              "id",
              "employee_id",
              "check_in",
              "check_out",
              "worked_hours",
            ],
            order: "check_in desc",
            limit: allHistory ? 50 : 1000, // Preservamos tu lógica de límites
          },
        ],
      },
      id: Date.now(),
    };

    // 6. Petición a Odoo
    const response = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: auth.sid || "", // Sesión activa
      },
      body: JSON.stringify(jsonSummary),
    });

    const data = await response.json();

    if (data.error) {
      return NextResponse.json(
        {
          success: false,
          error: data.error.message,
          details: data.error.data?.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      attendances: data.result,
    });
  } catch (error) {
    console.error("Error in attendance history route:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
