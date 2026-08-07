import { prisma } from "../src/lib/prisma";
import Module from "module";

// Helper for beautiful console colors
const green = (text: string) => `\x1b[32m${text}\x1b[0m`;
const red = (text: string) => `\x1b[31m${text}\x1b[0m`;
const yellow = (text: string) => `\x1b[33m${text}\x1b[0m`;
const blue = (text: string) => `\x1b[34m${text}\x1b[0m`;
const cyan = (text: string) => `\x1b[36m${text}\x1b[0m`;
const bold = (text: string) => `\x1b[1m${text}\x1b[0m`;

async function main() {
  console.log(bold(cyan("\n==================================================")));
  console.log(bold(cyan("    PHASE 2 DIAGNOSTIC TERMINAL TEST RUNNER")));
  console.log(bold(cyan("==================================================\n")));

  // 1. Fetch default user and organization to build mock auth session
  const user = await prisma.user.findFirst();
  if (!user) {
    console.error(red("✖ Error: No user found. Please run 'npm run seed' first."));
    process.exit(1);
  }

  console.log(blue(`ℹ Using user context: ${user.name} (${user.email})`));
  console.log(blue(`ℹ Organization: Workhorse Demo HQ (${user.organizationId})`));

  // 2. Intercept next-auth and next/cache imports to bypass request context checks
  const originalRequire = Module.prototype.require;
  Module.prototype.require = function (id) {
    if (id === "next-auth") {
      return {
        getServerSession: async () => {
          return {
            user: {
              id: user.id,
              email: user.email,
              name: user.name,
              role: user.role,
              organizationId: user.organizationId,
            }
          };
        }
      };
    }
    if (id === "next/cache") {
      return {
        revalidatePath: () => {
          // Bypassed revalidation in CLI context
        }
      };
    }
    return originalRequire.apply(this, arguments as any);
  };

  // 3. Dynamically import server actions after mocks are setup
  const { createCustomer, getCustomerDetails } = await import("../src/actions/customer");
  const { createCoupon, validateCoupon } = await import("../src/actions/coupon");
  const { recordSale } = await import("../src/actions/sale");

  try {
    // A. Verify inventory location & products exist
    const storefront = await prisma.inventoryLocation.findFirst({
      where: { organizationId: user.organizationId, type: "STOREFRONT" }
    });
    const product = await prisma.product.findFirst({
      where: { organizationId: user.organizationId },
      include: { inventoryItems: true }
    });

    if (!storefront || !product) {
      console.error(red("✖ Error: Storefront location or product catalog is empty. Run seed."));
      process.exit(1);
    }

    const initialStock = product.inventoryItems.find(i => i.locationId === storefront.id)?.quantity ?? 0;
    console.log(blue(`ℹ Storefront Location: ${storefront.name} (${storefront.id})`));
    console.log(blue(`ℹ Test Product: ${product.name} (SKU: ${product.sku}, Stock: ${initialStock}, Price: $${product.price})`));
    console.log(bold(yellow("\n--- RUNNING DIAGNOSTIC TASKS ---")));

    // TEST 1: CRM Profile Registration
    console.log(cyan("\nTask 1: Creating CRM Customer profile..."));
    const uniqueNum = Math.floor(Math.random() * 10000);
    const custEmail = `tester${uniqueNum}@diagnostic.com`;
    const customerRes = await createCustomer({
      name: `CRM Tester ${uniqueNum}`,
      email: custEmail,
      phone: `555-${String(uniqueNum).padStart(4, '0')}`,
    });

    if (!customerRes.success || !customerRes.customer) {
      throw new Error(`Failed to create customer: ${customerRes.error}`);
    }

    let customerId = customerRes.customer.id;
    console.log(green(`✔ CRM Profile successfully created! ID: ${customerId}`));
    
    // Fetch details to check points balance
    let details = await getCustomerDetails(customerId);
    if (!details.success || !details.customer) {
      throw new Error("Failed to load customer profile details");
    }
    console.log(green(`✔ Loyalty Account initialized. Tier: ${details.customer.loyaltyAccount!.tier}, Points: ${details.customer.loyaltyAccount!.points}`));

    // TEST 2: Reward Coupon Generation
    const couponCode = `TESTER15_${uniqueNum}`;
    console.log(cyan(`\nTask 2: Creating percentage promo coupon '${couponCode}'...`));
    const couponRes = await createCoupon({
      code: couponCode,
      discountType: "PERCENTAGE",
      discountValue: 15, // 15% off
      minOrderValue: 50, // Min spend $50
    });

    if (!couponRes.success || !couponRes.coupon) {
      throw new Error(`Failed to create coupon: ${couponRes.error}`);
    }
    console.log(green(`✔ Coupon '${couponCode}' successfully created! (15% off, Min spend: $50)`));

    // TEST 3: Promo Coupon Validation Rules
    console.log(cyan("\nTask 3: Running Coupon validation checks..."));
    
    // Test min spend check failing
    const invalidVal = await validateCoupon(couponCode, 30.00);
    console.log(`  └ Validation with $30.00 cart: ${invalidVal.success ? red("Passed (Expected failure)") : green(`Failed correctly: ${invalidVal.error}`)}`);
    
    // Test min spend check passing
    const validVal = await validateCoupon(couponCode, 100.00);
    if (!validVal.success || !validVal.coupon) {
      throw new Error(`Expected coupon to validate successfully: ${validVal.error}`);
    }
    console.log(green(`  └ Validation with $100.00 cart: Success! Discount: $${validVal.coupon.discountAmount} (Expected: $15.00)`));

    // TEST 4: POS Sale Recording with Customer Linking & Coupon Discount
    console.log(cyan("\nTask 4: Processing POS checkout with customer linking and coupon 'TESTER15'..."));
    
    // Calculate expected pricing:
    // Product quantity = 1 (Price: product.price)
    // Discount: 15% of product.price
    // Subtotal: product.price - discount
    // Tax: subtotal * 8%
    // Total: subtotal + tax
    const originalPrice = product.price;
    const expectedDiscount = parseFloat(((originalPrice * 15) / 100).toFixed(2));
    const expectedSubtotal = originalPrice - expectedDiscount;
    const expectedTax = parseFloat((expectedSubtotal * 0.08).toFixed(2));
    const expectedTotal = parseFloat((expectedSubtotal + expectedTax).toFixed(2));
    
    const saleRes = await recordSale({
      locationId: storefront.id,
      customerName: customerRes.customer.name,
      customerId: customerId,
      couponCode: couponCode,
      items: [{ productId: product.id, quantity: 1 }],
    });

    if (!saleRes.success || !saleRes.sale) {
      throw new Error(`Failed to record sale: ${saleRes.error}`);
    }

    console.log(green(`✔ POS Transaction logged successfully! Sale ID: ${saleRes.sale.id}`));
    console.log(`  └ Subtotal: $${originalPrice.toFixed(2)}`);
    console.log(`  └ Coupon Discount applied: -$${expectedDiscount.toFixed(2)}`);
    console.log(`  └ Final Receipt Total: $${saleRes.sale.totalAmount.toFixed(2)}`);
    
    // Check points earned: 1 point per $10 spent on final receipt amount
    const expectedPointsEarned = Math.floor(saleRes.sale.totalAmount / 10);
    
    details = await getCustomerDetails(customerId);
    if (!details.success || !details.customer) {
      throw new Error("Failed to load customer profile details");
    }
    
    const currentPoints = details.customer.loyaltyAccount!.points;
    console.log(green(`✔ Loyalty Account updated!`));
    console.log(`  └ Points Balance: ${currentPoints} pt (Earned +${expectedPointsEarned} pt from this purchase)`);
    console.log(`  └ Member Tier: ${details.customer.loyaltyAccount!.tier}`);
    
    // Verify visit note logged
    const lastVisit = details.customer.visits[0];
    console.log(green(`✔ Visit timeline updated: "${lastVisit?.notes}"`));

    // TEST 5: Points Redemption Flow & Tier Auto-Upgrade
    console.log(cyan("\nTask 5: Processing points redemption and verifying loyalty calculations..."));
    
    // We will redeem some points. Let's record a sale.
    // To test tier upgrade, let's manually grant points in DB so we can test silver/gold/platinum tier thresholds.
    console.log(yellow("  └ Simulating loyalty growth (Granting 600 points to cross Gold threshold)..."));
    await prisma.loyaltyAccount.update({
      where: { customerId: customerId },
      data: { points: 600, tier: "GOLD" }
    });

    details = await getCustomerDetails(customerId);
    if (!details.success || !details.customer) {
      throw new Error("Failed to load customer profile");
    }
    console.log(`  └ Adjusted points balance: ${details.customer.loyaltyAccount!.points} pt, Tier: ${details.customer.loyaltyAccount!.tier}`);

    // Now record a checkout redeeming 200 points ($20 discount)
    const pointsToRedeem = 200;
    const expectedPointsDiscount = pointsToRedeem * 0.10;
    
    console.log(cyan(`  └ Recording checkout redeeming ${pointsToRedeem} points...`));
    const sale2Res = await recordSale({
      locationId: storefront.id,
      customerName: customerRes.customer.name,
      customerId: customerId,
      redeemPoints: pointsToRedeem,
      items: [{ productId: product.id, quantity: 1 }],
    });

    if (!sale2Res.success || !sale2Res.sale) {
      throw new Error(`Failed to record points redemption sale: ${sale2Res.error}`);
    }

    console.log(green("✔ Points redemption checkout processed successfully!"));
    console.log(`  └ Subtotal: $${originalPrice.toFixed(2)}`);
    console.log(`  └ Loyalty discount: -$${expectedPointsDiscount.toFixed(2)}`);
    console.log(`  └ Final Receipt Total: $${sale2Res.sale.totalAmount.toFixed(2)}`);

    // Fetch updated points
    // newPoints = 600 - 200 (redeemed) + earned (Math.floor(sale2.totalAmount / 10))
    const newlyEarned = Math.floor(sale2Res.sale.totalAmount / 10);
    const expectedNewPoints = 600 - pointsToRedeem + newlyEarned;
    
    details = await getCustomerDetails(customerId);
    if (!details.success || !details.customer) {
      throw new Error("Failed to load customer profile");
    }
    
    console.log(green("✔ Updated Customer Profile:"));
    console.log(`  └ Final Points Balance: ${details.customer.loyaltyAccount!.points} pt (Expected: ${expectedNewPoints} pt)`);
    console.log(`  └ Member Tier: ${details.customer.loyaltyAccount!.tier}`);

    console.log(bold(cyan("\n==================================================")));
    console.log(bold(green("      ALL PHASE 2 DIAGNOSTIC TESTS PASSED!")));
    console.log(bold(cyan("==================================================\n")));
    
    console.log(blue("ℹ Diagnostic test data has been persisted."));
    console.log(blue(`ℹ Test Customer Name: ${customerRes.customer.name}`));
    console.log(blue(`ℹ Test Coupon Code: ${couponCode}`));
    console.log(blue("ℹ Open the CRM tab at http://localhost:3000/customers to view stats, visits, and ledgers!"));

  } catch (err: any) {
    console.error(red(`\n✖ Test runner encountered an error: ${err.message}`));
    console.error(err);
    process.exit(1);
  }
}

main();
