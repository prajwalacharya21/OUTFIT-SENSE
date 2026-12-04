import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { hashPassword } from '../src/server/auth/password';

function assertSafeNonProductionSeed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development seed script in NODE_ENV=production.');
  }
}

async function main() {
  assertSafeNonProductionSeed();

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run seed.');
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  try {
    const devPassword = process.env.DEV_SEED_PASSWORD ?? 'OutfitSenseDev!2026';
    const devPasswordHash = await hashPassword(devPassword);

    // 1. Development staff accounts (never for production)
    const staffAccounts = [
      {
        email: 'admin@outfitsense.local',
        role: 'SUPER_ADMIN' as const,
        fullName: 'Dev Super Admin',
        employeeCode: 'OS-EMP-001',
      },
      {
        email: 'manager@outfitsense.local',
        role: 'STORE_MANAGER' as const,
        fullName: 'Dev Store Manager',
        employeeCode: 'OS-EMP-002',
      },
      {
        email: 'support@outfitsense.local',
        role: 'FULFILLMENT_SUPPORT' as const,
        fullName: 'Dev Fulfillment Staff',
        employeeCode: 'OS-EMP-003',
      },
    ];

    for (const staff of staffAccounts) {
      const user = await prisma.user.upsert({
        where: { email: staff.email },
        update: { role: staff.role, isActive: true, passwordHash: devPasswordHash },
        create: {
          email: staff.email,
          passwordHash: devPasswordHash,
          role: staff.role,
          isActive: true,
        },
      });

      await prisma.staffProfile.upsert({
        where: { userId: user.id },
        update: { fullName: staff.fullName, employeeCode: staff.employeeCode, isActive: true },
        create: {
          userId: user.id,
          fullName: staff.fullName,
          employeeCode: staff.employeeCode,
          isActive: true,
        },
      });
    }

    // 2. Categories & Collections
    const categories = [
      { name: 'Casual Wear', slug: 'casual-wear', sortOrder: 1 },
      { name: 'Ethnic & Festive Wear', slug: 'ethnic-festive', sortOrder: 2 },
      { name: 'Indo-Western', slug: 'indo-western', sortOrder: 3 },
      { name: 'Party & Occasion Wear', slug: 'party-occasion', sortOrder: 4 },
    ];

    for (const category of categories) {
      await prisma.category.upsert({
        where: { slug: category.slug },
        update: { name: category.name, sortOrder: category.sortOrder },
        create: category,
      });
    }

    const collections = [
      { name: 'New Arrivals', slug: 'new-arrivals' },
      { name: 'Bestsellers', slug: 'bestsellers' },
      { name: 'Seasonal Collections', slug: 'seasonal-collections' },
    ];

    for (const collection of collections) {
      await prisma.collection.upsert({
        where: { slug: collection.slug },
        update: { name: collection.name },
        create: collection,
      });
    }

    // 3. Sizes & Colours
    const sizes = [
      { code: 'XS', label: 'Extra Small', sortOrder: 1 },
      { code: 'S', label: 'Small', sortOrder: 2 },
      { code: 'M', label: 'Medium', sortOrder: 3 },
      { code: 'L', label: 'Large', sortOrder: 4 },
      { code: 'XL', label: 'Extra Large', sortOrder: 5 },
      { code: 'XXL', label: '2XL', sortOrder: 6 },
    ];

    for (const size of sizes) {
      await prisma.size.upsert({
        where: { code: size.code },
        update: { label: size.label, sortOrder: size.sortOrder },
        create: size,
      });
    }

    const colours = [
      { name: 'Warm Ivory', hexCode: '#FAF7F2', sortOrder: 1 },
      { name: 'Charcoal Black', hexCode: '#1F1F23', sortOrder: 2 },
      { name: 'Champagne Gold', hexCode: '#C5A46D', sortOrder: 3 },
      { name: 'Rosewood', hexCode: '#8C4A4E', sortOrder: 4 },
    ];

    for (const colour of colours) {
      await prisma.colour.upsert({
        where: { name: colour.name },
        update: { hexCode: colour.hexCode, sortOrder: colour.sortOrder },
        create: colour,
      });
    }

    // 4. Tax Configuration (strictly disabled until business GSTIN confirmed)
    await prisma.taxConfiguration.upsert({
      where: { id: 'default' },
      update: {},
      create: {
        id: 'default',
        gstEnabled: false,
        notes: 'GST invoicing disabled until verified GSTIN and tax configuration are confirmed.',
      },
    });

    await prisma.storeSetting.upsert({
      where: { key: 'business_configuration_status' },
      update: {},
      create: {
        key: 'business_configuration_status',
        valueJson: {
          gstRegistered: null,
          gstInvoicingEnabled: false,
          courierConfigured: false,
          paymentGatewayConfigured: false,
          note: 'DEV FIXTURE — awaiting confirmed business settings',
        },
      },
    });

    // 5. Clearly labelled non-production sample catalogue + order fixture (idempotent)
    const ethnicCat = await prisma.category.findUniqueOrThrow({
      where: { slug: 'ethnic-festive' },
    });
    const casualCat = await prisma.category.findUniqueOrThrow({ where: { slug: 'casual-wear' } });
    const sizeS = await prisma.size.findUniqueOrThrow({ where: { code: 'S' } });
    const sizeM = await prisma.size.findUniqueOrThrow({ where: { code: 'M' } });
    const ivory = await prisma.colour.findUniqueOrThrow({ where: { name: 'Warm Ivory' } });
    const rosewood = await prisma.colour.findUniqueOrThrow({ where: { name: 'Rosewood' } });

    const devProduct1 = await prisma.product.upsert({
      where: { slug: 'dev-sample-anarkali-kurti-set' },
      update: {},
      create: {
        categoryId: ethnicCat.id,
        name: '[DEV FIXTURE] Chanderi Festive Anarkali Set',
        slug: 'dev-sample-anarkali-kurti-set',
        description:
          'Non-production development fixture for Admin Panel testing. Replace with verified product data.',
        fabric: 'Chanderi Cotton Blend',
        careInstructions: 'Dry clean recommended (sample fixture)',
        occasionTags: ['Festive', 'Evening'],
        basePricePaise: 349900,
        discountPricePaise: 299900,
        status: 'DRAFT',
      },
    });

    const devProduct2 = await prisma.product.upsert({
      where: { slug: 'dev-sample-linen-midi-dress' },
      update: {},
      create: {
        categoryId: casualCat.id,
        name: '[DEV FIXTURE] Tailored Linen Midi Dress',
        slug: 'dev-sample-linen-midi-dress',
        description:
          'Non-production development fixture for Admin Panel testing. Replace with verified product data.',
        fabric: 'Breathable Linen Blend',
        careInstructions: 'Gentle cold wash (sample fixture)',
        occasionTags: ['Casual', 'Workwear'],
        basePricePaise: 219900,
        status: 'DRAFT',
      },
    });

    const variantSpecs = [
      {
        productId: devProduct1.id,
        sku: 'DEV-ANR-S-IVR',
        sizeId: sizeS.id,
        colourId: ivory.id,
        onHand: 12,
      },
      {
        productId: devProduct1.id,
        sku: 'DEV-ANR-M-IVR',
        sizeId: sizeM.id,
        colourId: ivory.id,
        onHand: 2,
      },
      {
        productId: devProduct2.id,
        sku: 'DEV-LNN-M-RSW',
        sizeId: sizeM.id,
        colourId: rosewood.id,
        onHand: 8,
      },
    ];

    for (const spec of variantSpecs) {
      const existing = await prisma.productVariant.findUnique({ where: { sku: spec.sku } });
      if (!existing) {
        const variant = await prisma.productVariant.create({
          data: {
            productId: spec.productId,
            sku: spec.sku,
            sizeId: spec.sizeId,
            colourId: spec.colourId,
            inventory: {
              create: {
                onHand: spec.onHand,
                reserved: 0,
                lowStockThreshold: 3,
              },
            },
            movements: {
              create: {
                delta: spec.onHand,
                reason: 'INITIAL_STOCK',
                note: 'Non-production dev fixture seed',
              },
            },
          },
        });
        void variant;
      }
    }

    // 6. Sample Customer + Order + ReturnRequest + Promotion (DEV FIXTURES)
    const devCustomerUser = await prisma.user.upsert({
      where: { email: 'customer.fixture@outfitsense.local' },
      update: {},
      create: {
        email: 'customer.fixture@outfitsense.local',
        phone: '+919000000001',
        passwordHash: devPasswordHash,
        role: 'CUSTOMER',
        customerProfile: {
          create: {
            fullName: 'Ananya Rao [DEV FIXTURE]',
            whatsappOptIn: false,
            addresses: {
              create: {
                recipientName: 'Ananya Rao [DEV FIXTURE]',
                phone: '+919000000001',
                line1: '101 Sample Lane, Manipal',
                city: 'Udupi',
                state: 'Karnataka',
                pinCode: '576104',
                isDefault: true,
              },
            },
          },
        },
      },
      include: { customerProfile: true },
    });

    const sampleVariant = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: 'DEV-ANR-S-IVR' },
    });
    const exchangeTarget = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: 'DEV-ANR-M-IVR' },
    });

    const existingOrder = await prisma.order.findUnique({
      where: { orderNumber: 'OS-DEV-1001' },
    });
    if (!existingOrder && devCustomerUser.customerProfile) {
      const order = await prisma.order.create({
        data: {
          orderNumber: 'OS-DEV-1001',
          customerId: devCustomerUser.customerProfile.id,
          customerEmail: devCustomerUser.email,
          customerName: 'Ananya Rao [DEV FIXTURE]',
          customerPhone: '+919000000001',
          shippingAddressSnapshot: {
            line1: '101 Sample Lane, Manipal',
            city: 'Udupi',
            state: 'Karnataka',
            pinCode: '576104',
            country: 'IN',
          },
          paymentMethod: 'UPI',
          paymentStatus: 'CAPTURED',
          fulfillmentStatus: 'DELIVERED',
          subtotalPaise: 299900,
          discountPaise: 0,
          shippingPaise: 0,
          taxPaise: 0,
          totalPaise: 299900,
          items: {
            create: {
              variantId: sampleVariant.id,
              productNameSnapshot: devProduct1.name,
              skuSnapshot: sampleVariant.sku,
              sizeSnapshot: 'S',
              colourSnapshot: 'Warm Ivory',
              unitPricePaise: 299900,
              discountPaise: 0,
              quantity: 1,
              lineTotalPaise: 299900,
            },
          },
          statusHistory: {
            create: [
              { toStatus: 'PENDING', note: 'Dev fixture order placed' },
              { fromStatus: 'PENDING', toStatus: 'DELIVERED', note: 'Dev fixture delivered' },
            ],
          },
        },
        include: { items: true },
      });

      const orderItem = order.items[0];
      if (orderItem) {
        await prisma.returnRequest.create({
          data: {
            orderId: order.id,
            type: 'SIZE_EXCHANGE',
            status: 'REQUESTED',
            reason: 'Need one size up (S -> M) [DEV FIXTURE]',
            customerNotes: 'Sample size exchange request for Phase 2 admin testing',
            items: {
              create: {
                orderItemId: orderItem.id,
                quantity: 1,
                exchangeTargetVariantId: exchangeTarget.id,
              },
            },
          },
        });
      }
    }

    await prisma.promotion.upsert({
      where: { code: 'DEVWELCOME10' },
      update: {},
      create: {
        code: 'DEVWELCOME10',
        title: '[DEV FIXTURE] Sample 10% Promo',
        description: 'Non-production sample promo code for Admin Panel verification',
        discountType: 'PERCENT',
        value: 10,
        minOrderPaise: 150000,
        maxDiscountPaise: 50000,
        usageLimit: 100,
        isActive: false,
      },
    });

    console.info(
      'Seeded OUTFIT SENSE dev staff accounts, categories, collections, sizes, colours, and clearly labelled [DEV FIXTURE] data.',
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
