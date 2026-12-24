/**
 * Maps domain objects to the variables used inside the EmailJS templates.
 * Every key below is available as {{key}} in the matching template, including
 * recipient aliases (`to_email`, `hotel_email`, `to_name`) and structured
 * booking breakdown fields so every booking detail renders cleanly and accurately.
 */

const DEFAULT_HOTEL_EMAIL = 'pelanawhitehouse@gmail.com';
const DEFAULT_HOTEL_ADDRESS = 'No 42 Jayasayurupura Pelana, Weligama, Sri Lanka 81700';
const DEFAULT_HOTEL_PHONE = '+94 76 579 1763';

export function toContactTemplateParams(
  message,
  sentAt,
  format,
  hotelName,
  hotelEmail = DEFAULT_HOTEL_EMAIL,
  hotelMeta = {},
) {
  const senderName = String(message.name || message.fullName || 'Website Visitor').trim();
  const senderEmail = String(message.email || '').trim();
  const subject = String(message.subject || 'Website Inquiry').trim() || 'Website Inquiry';
  const phone = String(message.phone || '').trim() || 'Not provided';
  const body = String(message.message || '').trim();
  const recipientEmail = String(message.toEmail || hotelEmail || DEFAULT_HOTEL_EMAIL).trim();
  const hotelAddress = String(hotelMeta.address || DEFAULT_HOTEL_ADDRESS).trim();
  const hotelPhone = String(hotelMeta.phone || DEFAULT_HOTEL_PHONE).trim();

  return {
    hotel_name: hotelName,
    hotel_email: recipientEmail,
    hotel_address: hotelAddress,
    hotel_phone: hotelPhone,
    to_email: recipientEmail,
    to_name: hotelName,
    title: subject,
    subject,
    name: senderName,
    from_name: senderName,
    email: senderEmail,
    from_email: senderEmail,
    phone,
    message: body,
    time: format.dateTime(sentAt),
    reply_to: senderEmail,
  };
}

export function toBookingTemplateParams(
  booking,
  sentAt,
  format,
  hotelName,
  hotelEmail = DEFAULT_HOTEL_EMAIL,
  hotelMeta = {},
) {
  const roomName = booking.room?.name || booking.roomName || 'Accommodation';
  const guestName = String(
    booking.name || booking.guestName || booking.guestFullName || 'Guest',
  ).trim();
  const guestEmail = String(booking.email || booking.guestEmail || '').trim();
  const guestPhone = String(booking.phone || booking.guestPhone || '').trim() || 'Not provided';
  const guestCountry =
    String(booking.guestCountry || booking.guestNationality || '').trim() || 'Not specified';
  const bookingRef = String(booking.reference || 'N/A').trim();
  const recipientEmail = String(booking.toEmail || hotelEmail || DEFAULT_HOTEL_EMAIL).trim();
  const hotelAddress = String(hotelMeta.address || DEFAULT_HOTEL_ADDRESS).trim();
  const hotelPhone = String(hotelMeta.phone || DEFAULT_HOTEL_PHONE).trim();

  const pricePerNight =
    typeof booking.pricePerNight === 'number'
      ? format.money(booking.pricePerNight)
      : String(booking.pricePerNight || 'N/A');

  const totalPrice =
    typeof booking.totalPrice === 'number'
      ? format.money(booking.totalPrice)
      : String(booking.totalPrice || 'N/A');

  const roomSubtotal =
    typeof booking.roomSubtotal === 'number'
      ? format.money(booking.roomSubtotal)
      : String(booking.roomSubtotal || totalPrice);

  const addonsSubtotal =
    typeof booking.addonsSubtotal === 'number'
      ? format.money(booking.addonsSubtotal)
      : String(booking.addonsSubtotal || 'EUR 0.00');

  const airportSubtotal =
    typeof booking.airportSubtotal === 'number'
      ? format.money(booking.airportSubtotal)
      : String(booking.airportSubtotal || 'EUR 0.00');

  const cleaningFee =
    typeof booking.cleaningFee === 'number'
      ? format.money(booking.cleaningFee)
      : String(booking.cleaningFee || 'EUR 0.00');

  const formatCheckDate = (d) => {
    if (!d) return '';
    if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      return format.calendarDate(d);
    }
    return String(d);
  };

  const formattedCheckIn = formatCheckDate(booking.checkIn);
  const formattedCheckOut = formatCheckDate(booking.checkOut);

  const roomsSummary = String(booking.roomsSummary || roomName).trim();
  const packagesSummary =
    String(booking.packagesSummary || '').trim() || 'Room Only (No main package selected)';
  const addonsSummary = String(booking.addonsSummary || '').trim() || 'None selected';
  const airportSummary = String(booking.airportSummary || '').trim() || 'Not requested';
  const offerSummary = String(booking.offerSummary || '').trim() || 'None';
  const paymentMethod =
    String(booking.paymentMethod || '').trim() || 'Bank Transfer (to be arranged on confirmation)';
  const notes = String(booking.notes || booking.specialRequests || '').trim() || 'None';

  return {
    hotel_name: hotelName,
    hotel_email: recipientEmail,
    hotel_address: hotelAddress,
    hotel_phone: hotelPhone,
    to_email: recipientEmail,
    to_name: hotelName,
    booking_ref: bookingRef,
    subject: `Reservation ${bookingRef} - ${guestName} (${formattedCheckIn})`,
    guest_name: guestName,
    name: guestName,
    from_name: guestName,
    email: guestEmail,
    from_email: guestEmail,
    phone: guestPhone,
    guest_country: guestCountry,
    payment_method: paymentMethod,
    room_name: roomName,
    rooms_summary: roomsSummary,
    packages_summary: packagesSummary,
    addons_summary: addonsSummary,
    airport_summary: airportSummary,
    offer_summary: offerSummary,
    check_in: formattedCheckIn,
    check_out: formattedCheckOut,
    nights: String(booking.nights ?? '0'),
    guests: String(booking.guests ?? booking.guestCount ?? '1'),
    room_subtotal: roomSubtotal,
    addons_subtotal: addonsSubtotal,
    airport_subtotal: airportSubtotal,
    cleaning_fee: cleaningFee,
    price_per_night: pricePerNight,
    total_price: totalPrice,
    notes,
    time: format.dateTime(sentAt),
    reply_to: guestEmail,
  };
}
