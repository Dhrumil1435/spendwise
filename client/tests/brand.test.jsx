import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrandLogo } from '../src/components/common/BrandLogo';
import { rupeesToPaise, paiseToRupees, formatCurrency } from '../src/utils/currency';

describe('SpendWise Brand & Currency Utilities', () => {
  it('renders BrandLogo with SpendWise wordmark and tagline', () => {
    render(<BrandLogo />);
    expect(screen.getByRole('img', { name: /SpendWise Icon/i })).toBeInTheDocument();
    expect(screen.getByText(/^Spend$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Wise$/i)).toBeInTheDocument();
    expect(screen.getByText(/Track Smart\. Spend Wise\./i)).toBeInTheDocument();
  });

  it('converts rupees and paise using exact integer arithmetic', () => {
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise('2000')).toBe(200000);
    expect(paiseToRupees(125000)).toBe(1250);
    expect(formatCurrency(200000)).toBe('₹2,000');
    expect(formatCurrency(125050)).toBe('₹1,250.50');
  });
});
