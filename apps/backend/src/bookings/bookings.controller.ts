import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Req,
  Param,
  Res,
  Patch,
  Query,
  Headers,
} from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { SkipThrottle } from '@nestjs/throttler';

interface AuthenticatedRequest extends Request {
  user: { id: string; [key: string]: any };
}

@ApiTags('Bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('webhook')
  @SkipThrottle()
  async razorpayWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-razorpay-signature') signature?: string,
  ) {
    return this.bookingsService.handleRazorpayWebhook(req.rawBody, signature);
  }

  @Post()
  @UseGuards(RolesGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create Booking',
    description: 'Creates a booking and a Razorpay order (Protected)',
  })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() createBookingDto: CreateBookingDto,
  ) {
    return this.bookingsService.createBooking(createBookingDto, req.user.id);
  }

  @Post('verify')
  @ApiOperation({
    summary: 'Verify Payment',
    description: 'Verifies Razorpay signature and confirms booking',
  })
  async verifyPayment(@Body() verifyDto: VerifyPaymentDto) {
    return this.bookingsService.verifyPayment(verifyDto);
  }

  @Get('me')
  @UseGuards(RolesGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'My Bookings',
    description: 'Get all bookings for the logged-in customer',
  })
  async getMyBookings(@Req() req: AuthenticatedRequest) {
    return this.bookingsService.findByUser(req.user.id);
  }

  @Get('availability')
  @ApiOperation({
    summary: 'Check Availability',
    description: 'Get available time slots for a given date and duration',
  })
  async getAvailability(
    @Query('farmhouseId') farmhouseId: string,
    @Query('date') date: string,
    @Query('type') type: '12H' | '24H'
  ) {
    return this.bookingsService.getAvailability(farmhouseId, date, type);
  }

  @Get('calendar')
  @ApiOperation({
    summary: 'Booking Calendar',
    description: 'Per-day 12h/24h prices (weekend + overrides) and day/night slot status, in India time',
  })
  async getCalendar(
    @Query('farmhouseId') farmhouseId: string,
    @Query('from') from?: string,
    @Query('days') days?: string,
  ) {
    return this.bookingsService.getCalendar(farmhouseId, from, days ? Number(days) : undefined);
  }

  @Get('open-days')
  @ApiOperation({
    summary: 'Open Days (batch)',
    description: 'For up to 60 farmhouses: which upcoming days still have a free day and/or night slot',
  })
  async getOpenDays(
    @Query('ids') ids: string,
    @Query('from') from?: string,
    @Query('days') days?: string,
  ) {
    return this.bookingsService.getOpenDays((ids || '').split(','), from, days ? Number(days) : undefined);
  }

  @Post('quote')
  @ApiOperation({
    summary: 'Price Quote',
    description: 'Exact total, token and balance for a stay. Creates nothing and holds nothing.',
  })
  async quote(
    @Body()
    body: { farmhouseId: string; checkIn: string; checkOut: string; bookingType?: string; adults?: number; children?: number },
  ) {
    return this.bookingsService.quote(body);
  }

  @Get('booked-dates')
  @ApiOperation({
    summary: 'Get Booked Dates',
    description: 'Get array of date strings (YYYY-MM-DD) that are booked or blocked for a farmhouse',
  })
  async getBookedDates(@Query('farmhouseId') farmhouseId: string) {
    return this.bookingsService.getBookedDates(farmhouseId);
  }

  @Get('owner-analytics')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.OWNER)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Owner Analytics Dashboard',
    description: 'Get comprehensive aggregated analytics for farmhouse owners',
  })
  async getOwnerAnalytics(
    @Req() req: AuthenticatedRequest,
    @Query('farmhouseId') farmhouseId?: string,
    @Query('period') period?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.bookingsService.getOwnerAnalytics(
      req.user.id,
      req.user.role,
      farmhouseId,
      period,
      startDate,
      endDate,
    );
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.OWNER)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'All Bookings (Role Aware)',
    description: 'Get all bookings (System Admin sees all, Owner sees theirs)',
  })
  async getAllBookings(@Req() req: AuthenticatedRequest) {
    if (req.user.role === Role.OWNER) {
      return this.bookingsService.findByOwner(req.user.id);
    }
    return this.bookingsService.findAll();
  }

  @Post('admin')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.OWNER)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Admin Create Booking',
    description: 'Creates a confirmed booking on behalf of an end user',
  })
  async createAdminBooking(
    @Req() req: AuthenticatedRequest,
    @Body() createBookingDto: CreateBookingDto & { userId: string },
  ) {
    const { userId, ...dto } = createBookingDto;
    return this.bookingsService.createAdminBooking(dto, userId, req.user.id, req.user.role);
  }

  @Get(':id/invoice')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.CUSTOMER, Role.OWNER)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Download Invoice',
    description: 'Generates and streams a PDF invoice for a booking',
  })
  async getInvoice(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Res() res: any,
  ) {
    return this.bookingsService.generateInvoicePdf(id, res, req.user.id, req.user.role);
  }

  @Post('save')
  @UseGuards(RolesGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Save Booking for Later',
    description: 'Saves a draft booking without requiring immediate token payment',
  })
  async saveBooking(
    @Req() req: AuthenticatedRequest,
    @Body() createBookingDto: CreateBookingDto,
  ) {
    return this.bookingsService.saveBooking(createBookingDto, req.user.id);
  }

  @Patch(':id/rearrange')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.OWNER)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Rearrange Booking Dates',
    description: 'Allows Admin/Owner to move booking dates to new start & end dates',
  })
  async rearrangeBooking(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: { checkIn: string; checkOut: string },
  ) {
    return this.bookingsService.rearrangeBooking(id, body.checkIn, body.checkOut, req.user.id, req.user.role);
  }

  @Patch(':id/cancel')
  @UseGuards(RolesGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancel Booking',
    description: 'Cancel a booking with tiered refund policy (2h grace → 100%, 30d+ → 100%, 15-29d → 50%, <15d → 0%)',
  })
  async cancelBooking(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body('reason') reason?: string,
  ) {
    return this.bookingsService.cancelBooking(id, req.user.id, req.user.role, reason);
  }

  @Patch(':id/confirm-cash')
  @UseGuards(RolesGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Confirm Cash Payment',
    description: 'Both owner and user must confirm cash payment was made/received',
  })
  async confirmCashPayment(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.bookingsService.confirmCashPayment(id, req.user.role, req.user.id);
  }
}
