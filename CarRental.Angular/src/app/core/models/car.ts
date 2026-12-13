export interface Car {
  id: number;
  brand: string;
  model: string;
  dailyPrice: number;
  isAvailable: boolean;
}

/**
 * Payload accepted by POST /Cars and PUT /Cars/{id}.
 * The API assigns the identifier itself.
 */
export interface CarInput {
  brand: string;
  model: string;
  dailyPrice: number;
  isAvailable: boolean;
}
