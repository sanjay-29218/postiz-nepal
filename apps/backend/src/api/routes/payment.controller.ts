import {
  Controller,
  Get,
  HttpException,
  Param,
  Post,
  Query,
  RawBodyRequest,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request as ExpressRequest, Response } from 'express';
import { PaymentService } from '@gitroom/nestjs-libraries/services/payment/payment.service';

@ApiTags('Payment')
@Controller('/payment')
export class PaymentController {
  constructor(private readonly _paymentService: PaymentService) {}

  @Post('/:provider')
  async webhook(
    @Param('provider') provider: string,
    @Req() req: RawBodyRequest<Request>
  ) {
    try {
      return await this._paymentService.webhook(
        provider,
        req.rawBody,
        // @ts-ignore
        req.headers
      );
    } catch (e) {
      if (e instanceof HttpException) {
        throw e;
      }
      throw new HttpException(e, 500);
    }
  }

  // Browser redirect back from a prepaid provider (eSewa success_url /
  // failure_url, Khalti return_url). Unauthenticated: it only points at a
  // payment we created, the grant is decided by the server side verification.
  // Never throws, always redirects to our own billing page.
  @Get('/:provider/callback/:outcome')
  async prepaidCallback(
    @Param('provider') provider: string,
    @Param('outcome') outcome: string,
    @Query() query: Record<string, unknown>,
    @Req() req: ExpressRequest,
    @Res({ passthrough: false }) response: Response
  ) {
    let url = `${(process.env.FRONTEND_URL || '').replace(
      /\/+$/,
      ''
    )}/billing?payment=failed`;
    try {
      url = await this._paymentService.handlePrepaidCallback(
        provider,
        outcome,
        query,
        req.headers
      );
    } catch (err) {
      console.error('prepaid_callback_failed', (err as Error)?.message);
    }

    return response.redirect(302, url);
  }
}
