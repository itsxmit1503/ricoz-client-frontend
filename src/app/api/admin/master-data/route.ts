import { proxyAdminRequest } from "@/lib/adminBackendProxy";

export async function GET() {
  return proxyAdminRequest({
    method: "GET",
    path: "/admin/master-data",
  });
}
