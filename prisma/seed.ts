import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database with Multi-Tenancy structure...');

  // 0. Wipe DB to prevent conflicts since schema changed significantly
  await prisma.returnItem.deleteMany();
  await prisma.return.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.expenseCategory.deleteMany();
  await prisma.stockCountItem.deleteMany();
  await prisma.stockCountSession.deleteMany();
  await prisma.transferItem.deleteMany();
  await prisma.transferRequest.deleteMany();
  await prisma.goodsReceiptItem.deleteMany();
  await prisma.goodsReceipt.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.attendanceLog.deleteMany();
  await prisma.shift.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();

  // Wipe Phase 2 tables
  await prisma.rewardCoupon.deleteMany();
  await prisma.loyaltyTransaction.deleteMany();
  await prisma.loyaltyAccount.deleteMany();
  await prisma.customerVisit.deleteMany();
  await prisma.customer.deleteMany();

  await prisma.inventoryItem.deleteMany();
  await prisma.product.deleteMany();
  await prisma.inventoryLocation.deleteMany();
  await prisma.user.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.organization.deleteMany();

  // 1. Create Default Organization
  const org = await prisma.organization.create({
    data: {
      name: 'Workhorse Demo HQ',
    }
  });

  console.log(`Created Organization: ${org.name}`);

  // 2. Create Users
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('admin123', salt);

  const admin = await prisma.user.create({
    data: {
      organizationId: org.id,
      name: 'Super Admin',
      email: 'admin@workhorse.local',
      role: 'ADMIN',
      passwordHash,
    },
  });

  console.log(`Created admin user: ${admin.email}`);

  const staff1 = await prisma.user.create({
    data: {
      organizationId: org.id,
      name: 'Sarah Jenkins',
      email: 'manager@workhorse.local',
      role: 'STORE_MANAGER',
      passwordHash,
    },
  });

  const staff2 = await prisma.user.create({
    data: {
      organizationId: org.id,
      name: 'Marcus Reed',
      email: 'warehouse@workhorse.local',
      role: 'WAREHOUSE_STAFF',
      passwordHash,
    },
  });

  // 3. Create Inventory Locations
  const warehouseLoc = await prisma.inventoryLocation.create({
    data: { organizationId: org.id, name: 'Main Warehouse', type: 'WAREHOUSE' },
  });

  const storefrontLoc = await prisma.inventoryLocation.create({
    data: { organizationId: org.id, name: 'Storefront', type: 'STOREFRONT' },
  });

  // 4. Create Products and Inventory Items
  const productsData = [
    { sku: 'SKU-1001', name: 'Premium Widget', category: 'Electronics', price: 199.99, costPrice: 110.00, minStockThreshold: 100, qty: 450 },
    { sku: 'SKU-1002', name: 'Standard Widget', category: 'Electronics', price: 99.99, costPrice: 55.00, minStockThreshold: 150, qty: 80 },
    { sku: 'SKU-2041', name: 'Steel Bracket', category: 'Hardware', price: 12.50, costPrice: 6.00, minStockThreshold: 500, qty: 1200 },
    { sku: 'SKU-2045', name: 'Aluminum Bracket', category: 'Hardware', price: 15.00, costPrice: 7.50, minStockThreshold: 50, qty: 15 },
    { sku: 'SKU-4100', name: 'Display Monitor', category: 'Electronics', price: 399.00, costPrice: 220.00, minStockThreshold: 10, qty: 5 },
  ];

  const createdProducts = [];
  for (const p of productsData) {
    const product = await prisma.product.create({
      data: {
        organizationId: org.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        price: p.price,
        costPrice: p.costPrice,
        minStockThreshold: p.minStockThreshold,
        inventoryItems: {
          create: [
            {
              locationId: warehouseLoc.id,
              quantity: p.qty,
            },
            {
              locationId: storefrontLoc.id,
              quantity: Math.floor(p.qty * 0.15) + 10, // Stock storefront location as well
            }
          ]
        }
      },
    });
    createdProducts.push(product);
    console.log(`Created product: ${product.name}`);
  }

  // 5. Create Attendance Logs
  await prisma.attendanceLog.create({
    data: {
      organizationId: org.id,
      userId: staff1.id,
      clockIn: new Date(new Date().setHours(8, 0, 0, 0)), // Today 8am
    }
  });

  await prisma.attendanceLog.create({
    data: {
      organizationId: org.id,
      userId: staff2.id,
      clockIn: new Date(new Date().setHours(7, 30, 0, 0)), // Today 7:30am
    }
  });

  // 6. Create Activity Logs
  await prisma.activityLog.createMany({
    data: [
      { organizationId: org.id, userId: staff1.id, action: 'Clocked In', timestamp: new Date(new Date().setHours(8, 0, 0, 0)) },
      { organizationId: org.id, userId: staff2.id, action: 'Clocked In', timestamp: new Date(new Date().setHours(7, 30, 0, 0)) },
      { organizationId: org.id, userId: admin.id, action: 'Updated product SKU-1002 stock threshold', timestamp: new Date() },
    ]
  });

  // 7. Create Mock Sales for the last 7 days
  console.log('Seeding mock sales...');
  const customers = ['Alice Vance', 'Bob Martinez', 'Charlie Kim', 'Diana Prince', 'Evan Wright', 'Fiona Gallagher', 'George Costanza'];
  
  for (let i = 6; i >= 0; i--) {
    const salesCount = Math.floor(Math.random() * 2) + 2; // 2 to 3 sales per day
    for (let j = 0; j < salesCount; j++) {
      const saleDate = new Date();
      saleDate.setDate(saleDate.getDate() - i);
      saleDate.setHours(9 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 60), 0, 0);

      const customerName = Math.random() > 0.3 ? customers[Math.floor(Math.random() * customers.length)] : null;
      const productCount = Math.floor(Math.random() * 2) + 1; // 1 or 2 products
      const itemsToBuy = [];
      let totalAmount = 0;
      
      const chosenProducts = [...createdProducts].sort(() => 0.5 - Math.random()).slice(0, productCount);
      
      for (const prod of chosenProducts) {
        const qty = Math.floor(Math.random() * 3) + 1; // 1 to 3 items
        totalAmount += prod.price * qty;
        itemsToBuy.push({
          productId: prod.id,
          quantity: qty,
          unitPrice: prod.price,
          costPrice: prod.costPrice,
        });
      }
      
      await prisma.sale.create({
        data: {
          organizationId: org.id,
          customerName,
          totalAmount,
          createdAt: saleDate,
          items: {
            create: itemsToBuy.map(item => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              costPrice: item.costPrice,
            }))
          }
        }
      });
    }
  }

  // 8. Create V2 Phase 1 Seed Data
  console.log('Seeding V2 Phase 1 mock records...');
  
  const supplier1 = await prisma.supplier.create({
    data: {
      organizationId: org.id,
      name: 'Global Widget Wholesalers',
      contactEmail: 'sales@globalwidgets.local',
      contactPhone: '555-0199',
      leadTimeDays: 7,
    }
  });

  const supplier2 = await prisma.supplier.create({
    data: {
      organizationId: org.id,
      name: 'Hardware Parts Supply Co.',
      contactEmail: 'orders@hardwareparts.local',
      contactPhone: '555-0245',
      leadTimeDays: 4,
    }
  });

  // Create Purchase Order
  const po = await prisma.purchaseOrder.create({
    data: {
      organizationId: org.id,
      supplierId: supplier1.id,
      status: 'PARTIALLY_RECEIVED',
      expectedDeliveryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days from now
      items: {
        create: [
          {
            productId: createdProducts[0].id, // Premium Widget
            quantity: 100,
            unitCost: 110.00,
          },
          {
            productId: createdProducts[1].id, // Standard Widget
            quantity: 200,
            unitCost: 55.00,
          }
        ]
      }
    }
  });

  // Create Goods Receipt
  await prisma.goodsReceipt.create({
    data: {
      purchaseOrderId: po.id,
      receivedById: staff2.id, // Marcus Reed
      notes: 'Received initial shipment of widgets. Standard Widget was short by 50 units.',
      items: {
        create: [
          {
            productId: createdProducts[0].id,
            quantityReceived: 100,
          },
          {
            productId: createdProducts[1].id,
            quantityReceived: 150,
          }
        ]
      }
    }
  });

  // Create Transfer Request (Main Warehouse to Storefront)
  await prisma.transferRequest.create({
    data: {
      organizationId: org.id,
      fromLocationId: warehouseLoc.id,
      toLocationId: storefrontLoc.id,
      status: 'APPROVED',
      requestedById: staff1.id, // Sarah Jenkins
      approvedById: admin.id,    // Super Admin
      items: {
        create: [
          {
            productId: createdProducts[2].id, // Steel Bracket
            quantity: 100,
          },
          {
            productId: createdProducts[3].id, // Aluminum Bracket
            quantity: 10,
          }
        ]
      }
    }
  });

  // Create Stock Count Session
  await prisma.stockCountSession.create({
    data: {
      organizationId: org.id,
      locationId: storefrontLoc.id,
      status: 'COMPLETED',
      createdById: staff1.id,
      completedAt: new Date(),
      items: {
        create: [
          {
            productId: createdProducts[0].id,
            expectedQuantity: 77,
            actualQuantity: 75,
            variance: -2,
          },
          {
            productId: createdProducts[1].id,
            expectedQuantity: 22,
            actualQuantity: 22,
            variance: 0,
          }
        ]
      }
    }
  });

  // Get one of the sales to attach a return
  const sampleSale = await prisma.sale.findFirst({
    where: { organizationId: org.id },
    include: { items: true }
  });

  // 9. Seeding Customer CRM and Loyalty
  console.log('Seeding Customer CRM & Loyalty accounts...');
  const customer1 = await prisma.customer.create({
    data: {
      organizationId: org.id,
      name: 'Alice Vance',
      email: 'alice@vance.com',
      phone: '555-0101',
      loyaltyAccount: {
        create: {
          points: 340,
          tier: 'SILVER',
          transactions: {
            create: [
              { type: 'EARNED', points: 150, description: 'Points earned from purchase SALE-102' },
              { type: 'EARNED', points: 240, description: 'Points earned from purchase SALE-105' },
              { type: 'REDEEMED', points: -50, description: 'Redeemed points for checkout discount' },
            ]
          }
        }
      },
      visits: {
        create: [
          { notes: 'Discussed wholesale discounts on premium widgets.' },
          { notes: 'Purchased hardware parts and aluminum brackets.' }
        ]
      }
    }
  });

  const customer2 = await prisma.customer.create({
    data: {
      organizationId: org.id,
      name: 'Bob Martinez',
      email: 'bob@martinez.com',
      phone: '555-0102',
      loyaltyAccount: {
        create: {
          points: 1200,
          tier: 'PLATINUM',
          transactions: {
            create: [
              { type: 'EARNED', points: 800, description: 'Points earned from bulk order' },
              { type: 'EARNED', points: 400, description: 'Points earned from store visit' }
            ]
          }
        }
      },
      visits: {
        create: [
          { notes: 'Registered bob for platinum tier rewards.' }
        ]
      }
    }
  });

  const customer3 = await prisma.customer.create({
    data: {
      organizationId: org.id,
      name: 'Charlie Kim',
      email: 'charlie@kim.com',
      phone: '555-0103',
      loyaltyAccount: {
        create: {
          points: 45,
          tier: 'BRONZE',
          transactions: {
            create: [
              { type: 'EARNED', points: 45, description: 'First transaction sign-up bonus' }
            ]
          }
        }
      }
    }
  });

  // Create Reward Coupons
  await prisma.rewardCoupon.createMany({
    data: [
      {
        organizationId: org.id,
        code: 'WELCOME10',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        minOrderValue: 20,
        pointsCost: 0,
        isActive: true,
      },
      {
        organizationId: org.id,
        code: 'LOYALTY50',
        discountType: 'FIXED_AMOUNT',
        discountValue: 50,
        minOrderValue: 100,
        pointsCost: 500,
        isActive: true,
      },
      {
        organizationId: org.id,
        code: 'SUPER20',
        discountType: 'PERCENTAGE',
        discountValue: 20,
        minOrderValue: 150,
        pointsCost: 1000,
        isActive: true,
      }
    ]
  });

  // Connect some sales to Alice Vance to populate sales history
  const aliceSales = await prisma.sale.findMany({
    where: { organizationId: org.id },
    take: 2
  });

  for (const s of aliceSales) {
    await prisma.sale.update({
      where: { id: s.id },
      data: {
        customerId: customer1.id,
        customerName: 'Alice Vance'
      }
    });
  }

  // 10. Seeding V2 Phase 3: Expenses and Expense Categories
  console.log('Seeding V2 Phase 3: Expenses & Categories...');
  const catRent = await prisma.expenseCategory.create({
    data: { organizationId: org.id, name: 'Rent & Lease' }
  });
  const catUtils = await prisma.expenseCategory.create({
    data: { organizationId: org.id, name: 'Utilities' }
  });
  const catSalaries = await prisma.expenseCategory.create({
    data: { organizationId: org.id, name: 'Salaries & Payroll' }
  });
  const catMarketing = await prisma.expenseCategory.create({
    data: { organizationId: org.id, name: 'Marketing & Ads' }
  });
  const catInventory = await prisma.expenseCategory.create({
    data: { organizationId: org.id, name: 'Inventory Replenishment' }
  });

  // Seed expenses over the last 30 days
  const expensesData = [
    { categoryId: catRent.id, amount: 2500.00, description: 'Monthly store lease payment', daysAgo: 28 },
    { categoryId: catUtils.id, amount: 350.50, description: 'Electricity & water bill', daysAgo: 20 },
    { categoryId: catUtils.id, amount: 99.99, description: 'High-speed internet subscription', daysAgo: 15 },
    { categoryId: catMarketing.id, amount: 500.00, description: 'Local newspaper & social media campaign', daysAgo: 12 },
    { categoryId: catSalaries.id, amount: 4800.00, description: 'Bi-weekly staff payroll', daysAgo: 14 },
    { categoryId: catSalaries.id, amount: 4800.00, description: 'Bi-weekly staff payroll', daysAgo: 1 },
    { categoryId: catInventory.id, amount: 1500.00, description: 'Bulk order emergency hardware stock purchase', daysAgo: 8 },
  ];

  for (const exp of expensesData) {
    const expDate = new Date();
    expDate.setDate(expDate.getDate() - exp.daysAgo);
    await prisma.expense.create({
      data: {
        organizationId: org.id,
        categoryId: exp.categoryId,
        amount: exp.amount,
        description: exp.description,
        date: expDate,
      }
    });
  }

  console.log('Seeding complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
