import { Product } from "../entities/product.entity";

export interface IProductService {
    findAll(): Promise<Product[]>;
    findById(id: string): Promise<Product>;
    create(product: Product): Promise<Product>;
    update(product: Product): Promise<Product>;
    delete(id: string): Promise<void>;
}

export const PRODUCT_SERVICE = 'PRODUCT_SERVICE';