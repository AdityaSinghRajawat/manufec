import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import axios from 'axios';
import pRetry, { AbortError } from 'p-retry';

@Injectable()
export class PricingService {
  async fetchRandomNumber(): Promise<number> {
    const response = await axios.get(
      `https://csrng.net/csrng/csrng.php?min=1&max=100&_t=${Date.now()}`,
      {
        timeout: 1500,
      }
    );
    return response.data[0].random;
  }

  async applyPricingThreshold(randomNumber: number): Promise<{ markup: number; taxRate: number }> {
    // Add randomNumber * 10 ms artificial delay to simulate latency
    await new Promise((resolve) => setTimeout(resolve, randomNumber * 10));

    if (randomNumber < 40) {
      // throw a retryable error (simulate 503)
      const error: any = new Error('Simulated 503 Service Unavailable: Random number below threshold');
      error.status = 503;
      throw error;
    }

    return { markup: 1.1, taxRate: 0.2 };
  }

  async computeFinalPrice(baseCost: number): Promise<number> {
    try {
      const result = await pRetry(
        async () => {
          try {
            const randomNumber = await this.fetchRandomNumber();
            return await this.applyPricingThreshold(randomNumber);
          } catch (error: any) {
            // Check if error is an Axios error
            if (axios.isAxiosError(error)) {
              // Treat timeout as a retryable failure
              if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
                throw error;
              }
              if (error.response) {
                const status = error.response.status;
                // Retry ONLY on 503 / 5xx / 429 / axios timeout
                if (status >= 500 || status === 429) {
                  throw error;
                }
                // Do NOT retry on other 4xx errors — use p-retry's AbortError for non-retryable cases
                throw new AbortError(error);
              }
              // Network errors without response are treated as retryable infrastructure failures
              throw error;
            }

            // Check for simulated 503 threshold failure
            if (error?.status === 503) {
              throw error;
            }

            // For any unexpected errors, let's allow retry unless explicitly identified as non-retryable client errors
            throw error;
          }
        },
        {
          retries: 4,
          minTimeout: 200,
          maxTimeout: 2000,
          factor: 2,
          randomize: true,
        }
      );

      // Formula: finalPrice = baseCost × 1.1 (markup) × (1 + 0.2) (taxRate) = baseCost × 1.32
      const finalPrice = baseCost * result.markup * (1 + result.taxRate);
      return Number(finalPrice.toFixed(2));
    } catch (error) {
      // If all 5 attempts fail → throw HttpException with status 502 and body: { "error": "pricing_unavailable" }
      throw new HttpException({ error: 'pricing_unavailable' }, HttpStatus.BAD_GATEWAY);
    }
  }
}
