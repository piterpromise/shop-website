// Prisma Seed Script for Maison Soie & Couture
// Run with: npx tsx prisma/seed.ts or npx prisma db seed

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌟 Seeding Maison Soie & Couture database...");

  // 1. Clean existing records (optional during development)
  await prisma.auditLog.deleteMany({});
  await prisma.conciergeMessage.deleteMany({});
  await prisma.customOrder.deleteMany({});
  await prisma.appointment.deleteMany({});
  await prisma.testimonial.deleteMany({});
  await prisma.creation.deleteMany({});
  await prisma.user.deleteMany({});

  // 2. Users (Membres de la Maison & Clientes VIP)
  const adminUser = await prisma.user.create({
    data: {
      email: "eleonore@maison-couture.fr",
      name: "Éléonore de Valois",
      passwordHash: "$2b$10$e8w617u9V1j0A1GZ4rBq0.MhKk3y2v1Lq3oW1u9V1j0A1GZ4rBq0.", // hashedPassword
      role: "ADMIN",
      phone: "+33 1 42 68 55 00",
      avatar: "/couture/wedding1.webp",
    },
  });

  const stylistUser = await prisma.user.create({
    data: {
      email: "camille.laurent@maison-couture.fr",
      name: "Camille Laurent",
      passwordHash: "$2b$10$e8w617u9V1j0A1GZ4rBq0.MhKk3y2v1Lq3oW1u9V1j0A1GZ4rBq0.",
      role: "STYLIST",
      phone: "+33 6 12 34 56 78",
      avatar: "/couture/other-robes2.webp",
    },
  });

  const clientUser = await prisma.user.create({
    data: {
      email: "ines.mariage2026@gmail.com",
      name: "Inès M.",
      passwordHash: "$2b$10$e8w617u9V1j0A1GZ4rBq0.MhKk3y2v1Lq3oW1u9V1j0A1GZ4rBq0.",
      role: "CLIENT",
      phone: "+33 6 88 99 00 11",
      avatar: "/couture/testimonial1.webp",
    },
  });

  console.log("✅ Users created");

  // 3. Creations (Pièces de Collection Haute Couture)
  const celesteDress = await prisma.creation.create({
    data: {
      title: "Robe de Mariée « Céleste »",
      slug: "robe-de-mariee-celeste",
      category: "MARIEE",
      price: 3450.0,
      description: "Dentelle de Calais rebrodée main, traîne cathédrale vaporeuse et décolleté illusion en organza de soie.",
      fabricDetails: "Dentelle de Calais, Organza de Soie, Tulle de soie vaporeux",
      hoursOfWork: 180,
      imageUrl: "/couture/wedding3.webp",
      gallery: [
        "/couture/wedding3.webp",
        "/couture/wedding1.webp",
        "/couture/other-robes2.webp",
      ],
      isFeatured: true,
      isAvailable: true,
    },
  });

  const nocturneDress = await prisma.creation.create({
    data: {
      title: "Robe de Gala « Nocturne »",
      slug: "robe-de-gala-nocturne",
      category: "GALA",
      price: 2190.0,
      description: "Fourreau noir nuit drapé en faille de soie, incrustations de perles de jais et fente structurée.",
      fabricDetails: "Faille de soie italienne, perles de jais de Bohême",
      hoursOfWork: 140,
      imageUrl: "/couture/other-robes1.webp",
      gallery: [
        "/couture/other-robes1.webp",
        "/couture/other-robes3.webp",
      ],
      isFeatured: true,
      isAvailable: true,
    },
  });

  const cortegeRoyal = await prisma.creation.create({
    data: {
      title: "Cortège Royal & Demoiselles",
      slug: "cortege-royal",
      category: "CEREMONIE",
      price: 340.0,
      description: "Harmonie des silhouettes demoiselles, même bain de teinture sur crêpe georgette et encolure personnalisée.",
      fabricDetails: "Crêpe Georgette de Soie, doublure satin soyeux",
      hoursOfWork: 65,
      imageUrl: "/couture/testimonial4.webp",
      gallery: [
        "/couture/testimonial4.webp",
        "/couture/testimonial5.webp",
      ],
      isFeatured: false,
      isAvailable: true,
    },
  });

  const corsetScintillant = await prisma.creation.create({
    data: {
      title: "Bustier Corseté & Drapé Sculpté",
      slug: "bustier-corsete-drape",
      category: "CORSETERIE",
      price: 1480.0,
      description: "Baleinage souple en spirale, sculpture du tissu sur mannequin, entoilage d'organza et broderies fines.",
      fabricDetails: "Baleines acier trempé, Organza de soie, fil de soie précieux",
      hoursOfWork: 95,
      imageUrl: "/couture/testimonial7.webp",
      gallery: [
        "/couture/testimonial7.webp",
        "/couture/testimonial6.webp",
      ],
      isFeatured: true,
      isAvailable: true,
    },
  });

  console.log("✅ Creations created");

  // 4. Appointments (Séances d'essayage privé & Salons)
  await prisma.appointment.createMany({
    data: [
      {
        clientName: "Inès M.",
        clientEmail: "ines.mariage2026@gmail.com",
        clientPhone: "+33 6 88 99 00 11",
        date: new Date("2026-11-18"),
        startTime: "14:00",
        endTime: "16:00",
        serviceType: "ESSAYAGE_MARIEE",
        salonLocation: "Boudoir Privé Vendôme, Paris",
        stylistName: "Camille Laurent",
        notes: "Deuxième essayage de la toile. Ajustement du galbe du bustier et longueur de traîne.",
        status: "CONFIRMED",
        userId: clientUser.id,
      },
      {
        clientName: "Sofia V.",
        clientEmail: "sofia.val@luxury.com",
        clientPhone: "+33 6 77 11 22 33",
        date: new Date("2026-11-20"),
        startTime: "10:30",
        endTime: "12:00",
        serviceType: "CONSULTATION_STYLE",
        salonLocation: "Salon Privé Vendôme, Paris",
        stylistName: "Éléonore de Valois",
        notes: "Consultation création robe de gala pour Festival de Cannes 2027.",
        status: "CONFIRMED",
      },
      {
        clientName: "Hélène de Montmirail",
        clientEmail: "h.montmirail@chateau.fr",
        clientPhone: "+33 6 44 55 66 77",
        date: new Date("2026-11-24"),
        startTime: "16:30",
        endTime: "18:00",
        serviceType: "RETOUCHE_FINALE",
        salonLocation: "Suite Privée Lyon Bellecour",
        stylistName: "Camille Laurent",
        notes: "Contrôle ultime avant livraison sous housse soyeuse.",
        status: "PENDING",
      },
    ],
  });

  console.log("✅ Appointments created");

  // 5. Custom Orders (Commandes & Confection Sur-Mesure)
  await prisma.customOrder.create({
    data: {
      orderNumber: "CMD-2026-089",
      clientName: "Inès M.",
      clientEmail: "ines.mariage2026@gmail.com",
      clientPhone: "+33 6 88 99 00 11",
      creationTitle: "Robe de Mariée « Céleste »",
      creationId: celesteDress.id,
      totalPrice: 3450.0,
      depositPaid: 1800.0,
      currentStep: "COUPE_MOULAGE",
      measurements: {
        tourPoitrine: "88 cm",
        tourTaille: "64 cm",
        tourHanches: "92 cm",
        stature: "172 cm",
        longueurJupe: "115 cm",
      },
      targetDate: new Date("2027-04-15"),
      notes: "Dentelle florale spécifique avec motif arabesque descendant sur la hanche.",
      status: "IN_PROGRESS",
      userId: clientUser.id,
    },
  });

  await prisma.customOrder.create({
    data: {
      orderNumber: "CMD-2026-092",
      clientName: "Sofia V.",
      clientEmail: "sofia.val@luxury.com",
      clientPhone: "+33 6 77 11 22 33",
      creationTitle: "Robe de Gala « Nocturne »",
      creationId: nocturneDress.id,
      totalPrice: 2190.0,
      depositPaid: 1000.0,
      currentStep: "ESQUISSE",
      measurements: {
        tourPoitrine: "90 cm",
        tourTaille: "68 cm",
        tourHanches: "95 cm",
        stature: "176 cm",
      },
      targetDate: new Date("2027-05-10"),
      notes: "Décolleté dos nu plongeant avec chaînette d'or amovible.",
      status: "IN_PROGRESS",
    },
  });

  console.log("✅ Custom Orders created");

  // 6. Concierge Messages (Demandes de renseignements VIP)
  await prisma.conciergeMessage.createMany({
    data: [
      {
        firstName: "Charlotte",
        lastName: "de Saint-Germain",
        email: "c.saintgermain@art.fr",
        phone: "+33 6 99 11 22 44",
        eventDate: new Date("2027-06-20"),
        creationInterest: "Robe de Mariée Céleste",
        message: "Chère Maison Soie & Couture, je prépare mon mariage pour juin prochain au domaine des Roches. Je souhaiterais convenir d'un premier rendez-vous pour étudier une confection sur-mesure inspirée du modèle Céleste.",
        read: false,
        replied: false,
      },
      {
        firstName: "Victoria",
        lastName: "Benali",
        email: "victoria.b@paris-gala.com",
        phone: "+33 7 50 12 34 56",
        eventDate: new Date("2026-12-31"),
        creationInterest: "Fourreau Nocturne",
        message: "Bonjour, je cherche une robe sur-mesure pour le réveillon de l'Opéra Garnier. Est-il encore envisageable d'avoir un créneau d'essayage début décembre ?",
        read: true,
        replied: true,
      },
    ],
  });

  console.log("✅ Concierge Messages created");

  // 7. Testimonials (Avis Clientes de la Maison)
  await prisma.testimonial.createMany({
    data: [
      {
        clientName: "Inès M.",
        title: "Mariée · Collection Céleste",
        content: "Ma robe de mariée était encore plus belle que dans mes rêves. Le tombé de la dentelle et l'ajustement au millimètre ont ébloui tous nos invités !",
        rating: 5,
        dressModel: "Robe de Mariée Céleste",
        avatarUrl: "/couture/testimonial1.webp",
        isPublished: true,
      },
      {
        clientName: "Sofia V.",
        title: "Robe Princesse Éternité",
        content: "Une écoute exceptionnelle, un atelier digne des plus grands noms de la haute couture. Chaque rendez-vous était un pur moment de grâce.",
        rating: 5,
        dressModel: "Fourreau Éternité",
        avatarUrl: "/couture/testimonial6.webp",
        isPublished: true,
      },
      {
        clientName: "Camille R.",
        title: "Mariée · Cérémonie Privée",
        content: "La soie était d'une douceur infinie et le bustier tenait parfaitement sans aucune sensation de contrainte. Une prouesse artisanale.",
        rating: 5,
        dressModel: "Robe Soirée Rouge & Or",
        avatarUrl: "/couture/testimonial2.webp",
        isPublished: true,
      },
    ],
  });

  console.log("✅ Testimonials created");

  console.log("💎 Maison Soie & Couture database successfully seeded!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
