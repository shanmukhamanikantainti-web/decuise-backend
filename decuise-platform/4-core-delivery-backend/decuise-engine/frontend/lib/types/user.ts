export type AuthUser = {
	id: number;
	email: string;
	is_customer: boolean;
	is_restaurant: boolean;
	is_driver: boolean;
	is_superuser: boolean;
};

export type UsersResponse = {
	data: AuthUser[];
	total: number;
	page: number;
	page_size: number;
	total_pages: number;
};
