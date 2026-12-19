import { Komoditas, GradeMutu, Role } from "../generated/prisma/client";

export const dataPenggunaAwal = [
  {
    email: "petani@uji.local",
    name: "Budi Santoso (Petani)",
    role: Role.PETANI,
  },
  {
    email: "qc@uji.local",
    name: "Rina Kartika (Petugas QC)",
    role: Role.QC,
  },
  {
    email: "admin@uji.local",
    name: "Damar Pratama (Admin Micro-Hub)",
    role: Role.ADMIN,
  },
];

export const dataBatchAwal = [
  {
    farmerName: "Budi Santoso",
    commodityName: Komoditas.Cabai_Merah,
    weightKg: 250.5,
    grade: GradeMutu.GRADE_A,
    isOrganic: true,
    farmerPayout: "BRI-SIMULASI 0001-01-000101-50-1 a.n. Budi Santoso (0800-0000-0101)",
  },
  {
    farmerName: "Siti Rahma",
    commodityName: Komoditas.Beras_Organik,
    weightKg: 1200.0,
    grade: GradeMutu.GRADE_A,
    isOrganic: true,
    farmerPayout: "BNI-SIMULASI 0002-02-000202-50-2 a.n. Siti Rahma (0800-0000-0102)",
  },
  {
    farmerName: "Ahmad Fauzi",
    commodityName: Komoditas.Tomat,
    weightKg: 450.0,
    grade: GradeMutu.GRADE_B,
    isOrganic: false,
    farmerPayout: "MANDIRI-SIMULASI 0003-03-000303-50-3 a.n. Ahmad Fauzi (0800-0000-0103)",
  },
];
