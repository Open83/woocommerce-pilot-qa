/** Formats a whole-rupee amount the way the store prints it, e.g. 1598 -> "₹1,598.00". */
export function inr(amount: number): string {
	return `₹${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
