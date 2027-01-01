export type Testimonial = { quote: string; name: string; role: string };

/**
 * Add a quote only after the person has written or approved the exact words and
 * agreed to be named. The section stays hidden while this list is empty.
 */
export const testimonials: Testimonial[] = [];
