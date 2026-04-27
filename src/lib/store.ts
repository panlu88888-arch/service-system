import { Order } from "@/types/order";

class OrderStore {
  private orders: Order[] = [];

  getAll(): Order[] {
    return [...this.orders];
  }

  getById(id: string): Order | undefined {
    return this.orders.find((o) => o.id === id);
  }

  add(order: Order): Order {
    this.orders.push(order);
    return order;
  }

  update(id: string, data: Partial<Order>): Order | undefined {
    const index = this.orders.findIndex((o) => o.id === id);
    if (index === -1) return undefined;
    this.orders[index] = { ...this.orders[index], ...data, updatedAt: new Date().toISOString() };
    return this.orders[index];
  }

  delete(id: string): boolean {
    const index = this.orders.findIndex((o) => o.id === id);
    if (index === -1) return false;
    this.orders.splice(index, 1);
    return true;
  }

  clear(): void {
    this.orders = [];
  }
}

export const orderStore = new OrderStore();
