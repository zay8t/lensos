import type {LensRateResult} from './lens-rates';

interface CapturedPackagePricing {code:string}

/**
 * Cart metadata for a configured pair, from the lab rate sheet result.
 * A special lab rate (price on quote) stores 0 with lensPriceOnQuote, never a guessed price.
 * lensBasePriceKey keeps the package code (B1–B5, P1–P5 for progressive) the checkout recognises.
 */
export function configuratorPricing(rate:LensRateResult,selectedPackage:CapturedPackagePricing|undefined,progressive:boolean) {
  const priced=rate.status==='priced';
  const lensPrice=priced?rate.pairPrice:0;
  return {
    lensBasePriceKey:selectedPackage?(progressive?selectedPackage.code.replace('B','P'):selectedPackage.code):'',
    lensBasePriceValue:lensPrice,
    lensMultiplier:1,
    lensFinalPrice:lensPrice,
    lensPriceOnQuote:rate.status==='quote',
    isAsymmetricRx:priced?rate.asymmetric:undefined,
    rightEyeLensPrice:priced?rate.rightEye:undefined,
    leftEyeLensPrice:priced?rate.leftEye:undefined,
  };
}
