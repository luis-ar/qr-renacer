import { odooAuthenticate } from "@/utils/odoo";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    // 1. Obtener el ID del registro de asistencia (el ID que se creó en el Check-in)
    const { registryId } = await req.json();

    // 2. Generar fecha y hora actual en formato Odoo (YYYY-MM-DD HH:MM:SS)
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");

    // NOTA: Odoo almacena en UTC. Si el servidor de Odoo no está configurado para
    // ajustar zonas horarias automáticamente, asegúrate de enviar la hora en UTC.
    const checkOut =
      `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(
        now.getUTCDate()
      )} ` +
      `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(
        now.getUTCSeconds()
      )}`;

    // 3. Autenticación dinámica
    const auth = await odooAuthenticate();

    // 4. Variables de entorno
    const URL = process.env.NEXT_PUBLIC_ODOO_GENERAL; // https://renasur.odooperuerp.com/jsonrpc
    const DB = "renasur_test";
    const PASSWORD = process.env.NEXT_PUBLIC_PASSWORD_ODOO;

    if (!URL || !PASSWORD) {
      throw new Error("Configuración de Odoo incompleta en .env");
    }

    // 5. Estructura JSON-RPC para el método "write"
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
          "hr.attendance", // Modelo
          "write", // Método para actualizar registros existentes
          [
            [Number(registryId)], // Primer argumento: Lista de IDs a actualizar
            {
              check_out: checkOut, // Segundo argumento: Campos a modificar
            },
          ],
        ],
      },
      id: Date.now(),
    };

    // 6. Petición a Odoo
    const response = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: auth.sid || "",
      },
      body: JSON.stringify(jsonSummary),
    });

    const data = await response.json();

    // 7. Manejo de errores de Odoo
    if (data.error) {
      console.error(
        "Error en Check-out Odoo:",
        data.error.data || data.error.message
      );
      return NextResponse.json(
        {
          success: false,
          error: "No se pudo registrar la salida",
          details: data.error.data?.message || data.error.message,
        },
        { status: 400 }
      );
    }

    // Odoo devuelve true si el 'write' fue exitoso
    return NextResponse.json({
      success: true,
      result: data.result,
      message: "Salida registrada con éxito",
    });
  } catch (error) {
    console.error("Error in checkout route:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
