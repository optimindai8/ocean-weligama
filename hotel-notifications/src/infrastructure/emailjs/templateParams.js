/**
 * Maps domain objects to the variables used inside the EmailJS templates.
 * Every key below is available as {{key}} in the matching template, including
 * recipient aliases (`to_email`, `hotel_email`, `to_name`) so templates work
 * whether the owner inbox is hardcoded or bound to a template variable.
 */

export function toContactTemplateParams(
  message,
  sentAt,
  format,
  hotelName,
  hotelEmail = 'pelanawhitehouse@gmail.com',
) {
  const senderName = String(message.name || message.fullName || 'Website Visitor').trim();
  const senderEmail = String(message.email || '').trim();
  const subject = String(message.subject || 'Website Inquiry').trim() || 'Website Inquiry';
  const phone = String(message.phone || '').trim() || 'Not provided';
  const body = String(message.message || '').trim();
  const recipientEmail = String(message.toEmail || hotelEmail || 'pelanawhitehouse@gmail.com').trim();

  return {
    hotel_name: hotelName,
    hotel_email: recipientEmail,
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
  hotelEmail = 'pelanawhitehouse@gmail.com',
) {
  const roomName = booking.room?.name || booking.roomName || 'Accommodation';
  const guestName = String(
    booking.name || booking.guestName || booking.guestFullName || 'Guest',
  ).trim();
  const guestEmail = String(booking.email || booking.guestEmail || '').trim();
  const guestPhone = String(booking.phone || booking.guestPhone || '').trim() || 'Not provided';
  const bookingRef = String(booking.reference || 'N/A').trim();
  const recipientEmail = String(booking.toEmail || hotelEmail || 'pelanawhitehouse@gmail.com').trim();

  const pricePerNight =
    typeof booking.pricePerNight === 'number'
      ? format.money(booking.pricePerNight)
      : String(booking.pricePerNight || 'N/A');

  const totalPrice =
    typeof booking.totalPrice === 'number'
      ? format.money(booking.totalPrice)
      : String(booking.totalPrice || 'N/A');

  const formatCheckDate = (d) => {
    if (!d) return '';
    if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      return format.calendarDate(d);
    }
    return String(d);
  };

  return {
    hotel_name: hotelName,
    hotel_email: recipientEmail,
    to_email: recipientEmail,
    to_name: hotelName,
    booking_ref: bookingRef,
    subject: `New Booking ${bookingRef} - ${guestName} - ${totalPrice}`,
    guest_name: guestName,
    name: guestName,
    from_name: guestName,
    email: guestEmail,
    from_email: guestEmail,
    phone: guestPhone,
    room_name: roomName,
    check_in: formatCheckDate(booking.checkIn),
    check_out: formatCheckDate(booking.checkOut),
    nights: String(booking.nights ?? '0'),
    guests: String(booking.guests ?? booking.guestCount ?? '1'),
    price_per_night: pricePerNight,
    total_price: totalPrice,
    notes: String(booking.notes || booking.specialRequests || '').trim() || 'None',
    time: format.dateTime(sentAt),
    reply_to: guestEmail,
  };
}
