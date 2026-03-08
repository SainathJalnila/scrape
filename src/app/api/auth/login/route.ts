import { NextResponse } from "next/server";
import { login } from "@/lib/auth";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const formData = new FormData();
        formData.append("email", body.email);
        formData.append("password", body.password);

        const success = await login(formData);

        if (success) {
            return NextResponse.json({ message: "Logged in successfully" }, { status: 200 });
        } else {
            return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }
    } catch (error: any) {
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
