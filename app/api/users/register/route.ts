import { odooAuthenticate } from "@/utils/odoo";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    // 1. Obtener los datos del cuerpo de la petición (Frontend)
    const { name, email, phone, dni } = await req.json();

    // 2. Autenticación dinámica
    const auth = await odooAuthenticate();

    // 3. Variables de entorno
    const URL = process.env.NEXT_PUBLIC_ODOO_GENERAL; // Debe ser https://.../jsonrpc
    const DB = "renasur_test";
    const PASSWORD = process.env.NEXT_PUBLIC_PASSWORD_ODOO;

    if (!URL || !PASSWORD) {
      throw new Error("Configuración de Odoo incompleta en el servidor (.env)");
    }

    // 4. Estructura para CREAR el empleado en Odoo
    const jsonSummary = {
      jsonrpc: "2.0",
      method: "call",
      params: {
        service: "object",
        method: "execute_kw",
        args: [
          DB,
          auth.uid,
          PASSWORD,
          "hr.employee", // Modelo de empleados
          "create", // Método para crear nuevos registros
          [
            {
              name: name,
              work_email: email,
              work_phone: phone,
              active: true,
              identification_id: dni,
            },
          ],
        ],
      },
      id: Date.now(),
    };

    // 5. Enviar la petición a Odoo
    const response = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: auth.sid || "", // Opcional pero recomendado
      },
      body: JSON.stringify(jsonSummary),
    });

    const data = await response.json();

    // 6. Manejo de errores de Odoo (errores de validación, permisos, etc.)
    if (data.error) {
      console.error(
        "Odoo Create Error:",
        data.error.data || data.error.message
      );
      return NextResponse.json(
        {
          success: false,
          error: "Error al crear empleado en Odoo",
          details: data.error.data?.message || data.error.message,
        },
        { status: 400 }
      );
    }

    // Odoo devuelve el ID del nuevo registro creado si tiene éxito
    const newEmployeeId = data.result;

    return NextResponse.json({
      success: true,
      id: newEmployeeId,
      message: "Empleado creado exitosamente",
    });
  } catch (error) {
    console.error("Error en la ruta de registro:", error);
    return NextResponse.json(
      {
        error: "Error interno del servidor",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
