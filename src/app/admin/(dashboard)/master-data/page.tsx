"use client";

import {
  Boxes,
  Cpu,
  ExternalLink,
  Package,
  RefreshCw,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminStatCard from "@/components/admin/AdminStatCard";
import Button from "@/components/ui/Button";
import { adminService } from "@/services/admin.service";

interface MasterDataRegistry {
  id: string;
  name: string;
  icon: typeof Package;
  description: string;
  route: string;
  endpoint: string;
  count: number | null;
  loading: boolean;
  error: string | null;
}

export default function AdminMasterDataPage() {
  const [registries, setRegistries] = useState<MasterDataRegistry[]>([
    {
      id: "products",
      name: "Product & Component Catalog",
      icon: Package,
      description: "Master part numbers, bill of material roots, manufacturing revisions, and sellable units.",
      route: "/products",
      endpoint: "/api/v1/products",
      count: null,
      loading: true,
      error: null,
    },
    {
      id: "machines",
      name: "Fleet & Workstation Registry",
      icon: Cpu,
      description: "CNC milling centers, automated workcells, assembly stations, and inspection gantries.",
      route: "/machines",
      endpoint: "/api/v1/machines",
      count: null,
      loading: true,
      error: null,
    },
    {
      id: "inventory",
      name: "Inventory Bins & Stock Ledgers",
      icon: Boxes,
      description: "Warehouse zones, storage bin locations, raw stock allocations, and safety reorder thresholds.",
      route: "/inventory/stock",
      endpoint: "/api/v1/inventory",
      count: null,
      loading: true,
      error: null,
    },
    {
      id: "suppliers",
      name: "Approved Vendor Directory",
      icon: Truck,
      description: "Certified suppliers, contract lead times, procurement terms, and raw material vendor records.",
      route: "/suppliers",
      endpoint: "/api/v1/suppliers",
      count: null,
      loading: true,
      error: null,
    },
  ]);

  const [dataSource, setDataSource] = useState<string>("store");

  const loadAllRegistries = async () => {
  setRegistries((prev) => prev.map((r) => ({ ...r, loading: true })));
  try {
    const { counts, dataSource: source } = await adminService.masterDataWithMeta();
    setDataSource(source);
    setRegistries((prev) =>
      prev.map((r) => ({ ...r, count: counts[r.id as keyof typeof counts] ?? null, loading: false, error: null }))
    );
  } catch (err: unknown) {
    const msg = (err as Error).message || "Failed";
    setRegistries((prev) => prev.map((r) => ({ ...r, count: null, loading: false, error: msg })));
  }
};

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadAllRegistries();
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <AdminPageHeader
        title="Master Data Repositories"
        description="Centralized administration of authoritative manufacturing definitions, equipment registries, inventory ledgers, and vendor directories."
        breadcrumbs="Console / Master Data"
        badge={dataSource === "database" ? "Live Database" : "Standby Memory"}
        badgeVariant={dataSource === "database" ? "database" : "store"}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadAllRegistries}
            className="border-slate-700 bg-[#0c111e] text-slate-200 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Refresh Registries
          </Button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {registries.map((r) => (
          <AdminStatCard
            key={r.id}
            title={r.name}
            value={r.count}
            icon={r.icon}
            loading={r.loading}
            error={r.error}
            subtitle={r.count !== null ? `${r.count} registered records` : "Live API connection"}
          />
        ))}
      </div>

      {/* Registries Detailed Directory */}
      <div className="space-y-4">
        <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-purple-300">
          Operational Master Repositories
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {registries.map((r) => {
            const Icon = r.icon;
            return (
              <div
                key={r.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0c111e] p-5 shadow-sm transition hover:border-slate-700"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#121826] text-purple-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-bold text-white tracking-tight">
                        {r.name}
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] text-slate-300 font-semibold">
                      {r.endpoint}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-200 leading-relaxed">
                    {r.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-3">
                  <span className="font-mono text-xs text-slate-200 font-semibold">
                    {r.loading
                      ? "Querying…"
                      : r.error
                      ? "Standby / Empty"
                      : `${r.count} active entries`}
                  </span>

                  <Link
                    href={r.route}
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-purple-300 hover:text-white"
                  >
                    <span>Open Module</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
