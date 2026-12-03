"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { DashboardShell } from "@/components/dashboard-shell";
import { adminSidebarMenus } from "@/components/admin-sidebar-menus";
import { useListAllUsersQuery } from "@/lib/services/auth-api";
import { cn } from "@/lib/utils";

const ROLE_OPTIONS = [
	{ label: "All Roles", value: "" },
	{ label: "Customer", value: "customer" },
	{ label: "Restaurant", value: "restaurant" },
	{ label: "Driver", value: "driver" },
	{ label: "Superuser", value: "superuser" },
] as const;

const PAGE_SIZE = 20;

function roleBadge(label: string, active: boolean) {
	const colors: Record<string, string> = {
		customer: "bg-blue-50 text-blue-800 border-blue-200",
		restaurant: "bg-purple-50 text-purple-800 border-purple-200",
		driver: "bg-amber-50 text-amber-800 border-amber-200",
		superuser: "bg-rose-50 text-rose-800 border-rose-200",
	};
	return (
		<span
			className={cn(
				"inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
				active
					? (colors[label] ??
							"bg-gray-50 text-gray-700 border-gray-200")
					: "bg-gray-50 text-gray-400 border-gray-200",
			)}
		>
			{label}
		</span>
	);
}

export default function AdminUsersPage() {
	const { data: session, status: authStatus } = useSession();
	const isSuperuser = Boolean(session?.user?.is_superuser);
	const isAuthed = authStatus === "authenticated";

	const [page, setPage] = useState(1);
	const [roleFilter, setRoleFilter] = useState("");

	const { data, isLoading, isFetching, error } = useListAllUsersQuery(
		{ page, page_size: PAGE_SIZE, role: roleFilter || undefined },
		{ skip: !isAuthed || !isSuperuser },
	);

	const users = data?.data ?? [];
	const total = data?.total ?? 0;
	const totalPages = data?.total_pages ?? 1;

	// Guard: auth loading
	if (authStatus === "loading") {
		return (
			<DashboardShell
				roleTitle="Admin"
				sidebarMenus={adminSidebarMenus}
				stats={[]}
				cards={[]}
			>
				<div className="flex items-center justify-center py-20 text-muted-foreground">
					Loading session…
				</div>
			</DashboardShell>
		);
	}

	// Guard: not authenticated
	if (authStatus === "unauthenticated") {
		return (
			<DashboardShell
				roleTitle="Admin"
				sidebarMenus={adminSidebarMenus}
				stats={[]}
				cards={[]}
			>
				<div className="flex items-center justify-center py-20 text-muted-foreground">
					Sign in to access the admin dashboard.
				</div>
			</DashboardShell>
		);
	}

	// Guard: not superuser
	if (!isSuperuser) {
		return (
			<DashboardShell
				roleTitle="Admin"
				sidebarMenus={adminSidebarMenus}
				stats={[]}
				cards={[]}
			>
				<div className="flex items-center justify-center py-20 text-muted-foreground">
					You do not have permission to access this page.
				</div>
			</DashboardShell>
		);
	}

	return (
		<DashboardShell
			roleTitle="Admin"
			subtitle="Manage platform users"
			sidebarMenus={adminSidebarMenus}
			stats={[
				{ label: "Total Users", value: total },
				{ label: "Page", value: `${page} / ${totalPages}` },
			]}
			cards={[]}
		>
			{/* Role filter */}
			<div className="mb-4 flex items-center gap-2">
				<span className="text-sm font-medium text-muted-foreground">
					Filter by role:
				</span>
				<div className="flex flex-wrap gap-1.5">
					{ROLE_OPTIONS.map((opt) => (
						<button
							key={opt.value}
							onClick={() => {
								setRoleFilter(opt.value);
								setPage(1);
							}}
							className={cn(
								"rounded-full border px-3 py-1 text-xs font-medium transition-colors",
								roleFilter === opt.value
									? "bg-primary text-primary-foreground border-primary"
									: "bg-background text-muted-foreground border-input hover:bg-accent",
							)}
						>
							{opt.label}
						</button>
					))}
				</div>
				{isFetching && (
					<span className="ml-auto text-xs text-muted-foreground">
						Refreshing…
					</span>
				)}
			</div>

			{/* Users table */}
			{isLoading ? (
				<div className="flex items-center justify-center py-20 text-muted-foreground">
					Loading users…
				</div>
			) : error ? (
				<div className="flex items-center justify-center py-20 text-destructive">
					Failed to load users.
				</div>
			) : users.length === 0 ? (
				<div className="flex items-center justify-center py-20 text-muted-foreground">
					No users found.
				</div>
			) : (
				<>
					<div className="overflow-x-auto rounded-lg border">
						<table className="min-w-full divide-y divide-border">
							<thead className="bg-muted/50">
								<tr>
									<th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
										ID
									</th>
									<th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
										Email
									</th>
									<th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
										Roles
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border bg-background">
								{users.map((u) => (
									<tr
										key={u.id}
										className="transition-colors hover:bg-muted/30"
									>
										<td className="whitespace-nowrap px-4 py-3 text-sm text-muted-foreground">
											#{u.id}
										</td>
										<td className="whitespace-nowrap px-4 py-3 text-sm font-medium">
											{u.email}
										</td>
										<td className="whitespace-nowrap px-4 py-3">
											<div className="flex flex-wrap gap-1.5">
												{roleBadge(
													"customer",
													u.is_customer,
												)}
												{roleBadge(
													"restaurant",
													u.is_restaurant,
												)}
												{roleBadge(
													"driver",
													u.is_driver,
												)}
												{roleBadge(
													"superuser",
													u.is_superuser,
												)}
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>

					{/* Pagination */}
					<div className="mt-4 flex items-center justify-between">
						<p className="text-sm text-muted-foreground">
							Showing {(page - 1) * PAGE_SIZE + 1}–
							{Math.min(page * PAGE_SIZE, total)} of {total} users
						</p>
						<div className="flex items-center gap-2">
							<button
								disabled={page <= 1}
								onClick={() =>
									setPage((p) => Math.max(1, p - 1))
								}
								className={cn(
									"rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
									page <= 1
										? "cursor-not-allowed border-input text-muted-foreground/50"
										: "border-input text-foreground hover:bg-accent",
								)}
							>
								Previous
							</button>
							<button
								disabled={page >= totalPages}
								onClick={() =>
									setPage((p) => Math.min(totalPages, p + 1))
								}
								className={cn(
									"rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
									page >= totalPages
										? "cursor-not-allowed border-input text-muted-foreground/50"
										: "border-input text-foreground hover:bg-accent",
								)}
							>
								Next
							</button>
						</div>
					</div>
				</>
			)}
		</DashboardShell>
	);
}
