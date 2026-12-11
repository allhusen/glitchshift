import { samples as observations, gearboxExtended } from "./observations.js";

export const profiles = [
  ...observations("Audi", "A3", "03035d673cfa897cec34097fee1db142f751e1d1", [
    ["7E1.7E9.22380A", [2015, 2016, 2017, 2019, 2022, 2023, 2024]], // transmission shaft speed
    ["7E1.7E9.223841", [2018]] // transmission controller data
  ]),
  ...observations("Audi", "A3 e-tron", "6c6d595fc8cb41b1946b45832a0db34c5d879138", [
    ["7E1.7E9.222104", [2017, 2018]] // transmission fluid temperature
  ]),
  {
    make: "Audi", model: "A5", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Audi-A5/blob/66d7387cfa9dcb73e0b7b5fb41187f4fa31eb0ff/tests/test_cases/2018/commands/7E1.7E9.222104.yaml"
  },
  ...observations("Audi", "A5", "6fdb4b8147131e0f45a732ec32b4e224282a60fc", [
    ["7E1.7E9.222104", [2009, 2010, 2012, 2013, 2017, 2019, 2020, 2022, 2023]] // transmission fluid temperature
  ]),
  ...observations("Audi", "A7", "9c9048b29238a8cccaee2a40969512daadab3912", [
    ["7E1.7E9.222104", [2011, 2012, 2014, 2020, 2021]] // transmission fluid temperature
  ]),
  ...observations("Audi", "Q2", "56439ccff25698ec17facfbb59da68fe78292e12", [
    ["7E1.222104", [2020]], // transmission fluid temperature
    ["7E1.7E9.22102B", [2017]], // gearbox clutch readings
    ["7E1.223887", [2018]] // transmission controller data
  ]),
  ...observations("Audi", "Q3", "07111a0da63fe455a3755fa4325ecbc18908179c", [
    ["7E1.222104", [2017, 2019, 2020, 2023, 2026]], // transmission fluid temperature
    ["7E1.7E9.222102", [2021, 2025]], // transmission shaft speed
    ["7E1.223841", [2022]] // transmission controller data
  ]),
  {
    make: "Audi", model: "Q5", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Audi-Q5/blob/834b2668c6a19fb161e304e24949ff65f2b33016/tests/test_cases/2018/commands/7E1.7E9.222104.yaml"
  },
  ...observations("Audi", "Q5", "e5821510bf6888fcd1ef18def38ede615e7091c3", [
    ["7E1.7E9.222104", [2015, 2016, 2019, 2020, 2021, 2022]] // transmission fluid temperature
  ]),
  ...observations("Audi", "Q7", "52e1fb7c33cc5cdb3c38e994ea9bd2e5d314ded9", [
    ["7E1.7E9.222104", [2015, 2017, 2018, 2019, 2020, 2021]] // transmission fluid temperature
  ]),
  ...observations("Audi", "Q8", "11a508aed5e8f22bf1d1abaa65a195191552f818", [
    ["7E1.7E9.222104", [2019, 2025, 2026]] // transmission fluid temperature
  ]),
  ...observations("Audi", "RS 5", "c0fd308c46a0a5fb4e5c218827a8c8d9d5da8603", [
    ["7E1.7E9.222104", [2019]] // transmission fluid temperature
  ]),
  ...observations("Audi", "RS 6", "2bc0e0ba1528474d6b685d01b82e5c20e99479af", [
    ["7E1.7E9.222104", [2024]] // transmission fluid temperature
  ]),
  ...observations("Audi", "S3", "3cacfd19d4b38754c820bd7cdeb42bd71c7dfbb0", [
    ["7E1.7E9.222104", [2016, 2018]] // transmission fluid temperature
  ]),
  ...observations("Audi", "S4", "7167d5eacaf993e35395c4cb047d707ce6618ac6", [
    ["7E1.7E9.222104", [2011, 2013, 2015, 2018, 2020, 2021, 2023, 2024]] // transmission fluid temperature
  ]),
  ...observations("Audi", "S5", "b7952265b08d53acb0f8224947d187f37a74bde0", [
    ["7E1.7E9.222104", [2016, 2017, 2022, 2023, 2024]] // transmission fluid temperature
  ]),
  ...observations("Audi", "S6", "6f62014894df05b31aca214d7098c6f9723ce057", [
    ["7E1.7E9.222104", [2022]] // transmission fluid temperature
  ]),
  ...observations("Audi", "S8", "851c10fad3d8999aac23841bd4b6089d5a9331a1", [
    ["7E1.7E9.222104", [2013, 2016, 2017]] // transmission fluid temperature
  ]),
  ...observations("Audi", "SQ2", "6bba32dc930caf80735b52381cbdd7ce12c9d785", [
    ["7E1.222104", [2019]] // transmission fluid temperature
  ]),
  ...observations("Audi", "SQ7", "ddcf996198d8ceadcb3df428548f39ba19fd1f75", [
    ["7E1.7E9.222104", [2023]] // transmission fluid temperature
  ]),
  ...observations("Audi", "TT", "4ab86982825db29c350ac7082a2d702909f3781b", [
    ["7E1.223887", [2015, 2016, 2017]] // transmission controller data
  ]),
  ...observations("Audi", "TTS", "caa0019f94b9a0de1339a7b992770f92c63cc593", [
    ["7E1.7E9.223887", [2015]] // transmission controller data
  ]),
  ...observations("BMW", "1 Series", "ede84928ea4d01f9e3128d2a67701f6e8cdc1665", [
    ["6F1.618.22DA12|e=18,fc=1,f=2012-", [2013, 2015, 2017, 2018, 2019]] // transmission fluid temperature
  ], gearboxExtended),
  ...observations("BMW", "2 Series", "960f9023122339ddac5d07507a844a0870f58575", [
    ["6F1.618.22DA22|e=18,fc=1,f=2012-", [2015, 2016, 2017, 2018, 2019, 2020, 2022, 2023, 2024, 2025]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "3 Series", "3aaca2c7efa6dc17e2db061b1d6412bd0097bda9", [
    ["6F1.618.22DA22|e=18,fc=1,f=2012-", [2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]], // torque converter readings
    ["6F1.618.210A|e=18,fc=1,f=2026-;-2019", [2008, 2010, 2011]] // transmission fluid temperature
  ], gearboxExtended),
  ...observations("BMW", "4 Series", "0aae2699fdeb9de7f73af52ebba440c634b2d006", [
    ["6F1.618.22DA12|e=18,fc=1,f=2028-;-2020", [2014, 2015, 2016, 2017, 2018, 2019]] // transmission fluid temperature
  ], gearboxExtended),
  ...observations("BMW", "5 Series", "ce6b9266fc0c01e17f5a4087a41e459b37bc4dc5", [
    ["6F1.618.22DA12|e=18,fc=1,f=2007-", [2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023]] // transmission fluid temperature
  ], gearboxExtended),
  ...observations("BMW", "6 Series", "b85a5cba9c7a5b7d03773792a266d0f8dfddc5b8", [
    ["6F1.618.22DA22|e=18,fc=1", [2014, 2021]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "7 Series", "4378cdd8fb3ecb6d502c92b24f2b029f709805b0", [
    ["6F1.618.22DA12|e=18,fc=1", [2011, 2012, 2013, 2017, 2020]] // transmission fluid temperature
  ], gearboxExtended),
  ...observations("BMW", "M2", "ef2690ac1521e68ce35156a2896d1ed7f97e384d", [
    ["6F1.618.22DA22|e=18,fc=1", [2023, 2024, 2025]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "M3", "2bc5f6ffb1d46c7975a793de76e2f54f1605d4b6", [
    ["6F1.618.22DA22|e=18,fc=1", [2024]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "M4", "7bdb47cb8168f749bd6b4f88b58f04108ea305b4", [
    ["6F1.618.22DA22|e=18,fc=1", [2022, 2025, 2026]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "M5", "4243776fd1ee87119f3a903b73e73cecf52666f6", [
    ["6F1.618.22DA22|e=18,fc=1,f=2007-", [2018, 2023]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "X1", "9a93dd79f5b74766684674d2721e378677430b94", [
    ["6F1.618.22DA22|e=18,fc=1,f=-2022", [2017, 2018, 2021]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "X3", "d76cc8d5ed7f27f295cc46d35b47f2fad3173eb8", [
    ["6F1.618.22DA22|e=18,fc=1", [2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "X4", "87deeef0bd006655fdf64646b8d5398a0dc20603", [
    ["6F1.618.22DA22|e=18,fc=1", [2015, 2019, 2024]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "X5", "f5b9d90b21ce704022250edbcc7d15e618cd9d53", [
    ["6F1.618.22DA22|e=18,fc=1,f=2014-", [2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "X5 M", "525139c5dd1661ee0ad5fa97e2a9f725d24c89ef", [
    ["6F1.618.22DA22|e=18,fc=1", [2016, 2025]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "X6", "c9029739c8b15e80caf9ebdaadbebeef9fd0312b", [
    ["6F1.618.22DA12|e=18,fc=1", [2018]] // transmission fluid temperature
  ], gearboxExtended),
  ...observations("BMW", "X7", "6bc1b162bafb854e54c6babad692faf11e17e1dc", [
    ["6F1.618.22DA22|e=18,fc=1", [2019, 2020, 2022, 2023, 2025, 2026]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "XM", "6e681b9e4e7b47340f21eab0135efc5a4d1cdb15", [
    ["6F1.618.22DA22|e=18,fc=1", [2024]] // torque converter readings
  ], gearboxExtended),
  ...observations("BMW", "Z4", "c6efdd193ab9a64ddfedaaa0c89836dbd8f1c5ab", [
    ["6F1.618.22DA22|e=18,fc=1", [2019, 2020, 2022]], // torque converter readings
    ["6F1.618.210A|e=18,fc=1", [2010]] // transmission fluid temperature
  ], gearboxExtended),
  {
    make: "Mercedes-Benz", model: "C-Class", years: [2015, 2015], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Mercedes-Benz-C-Class/blob/0c433cfb97fb85a6af4e86763c7e54c510506e91/tests/test_cases/2015/commands/7E1.7E9.220234.yaml"
  },
  ...observations("Mercedes-Benz", "C-Class", "6b67964624ec0c8d57d678b359555d0455039d06", [
    ["7E1.7E9.2130", [2013]] // transmission fluid temperature
  ]),
  ...observations("Mercedes-Benz", "E-Class", "15f06ba44b6e2fabe3308be690097dc5cf85013a", [
    ["7E1.7E9.220230", [2014, 2016, 2018]] // transmission fluid temperature
  ]),
  ...observations("Mercedes-Benz", "GLE-Class", "6b93cb06813ac0ef747a5d092c77103b9b415459", [
    ["7E1.7E9.220230", [2022]] // transmission fluid temperature
  ]),
  ...observations("Mercedes-Benz", "M-Class", "31c9e82d04634e30c55096f42672ccde510ac4d6", [
    ["7E1.7E9.2130", [2012]] // transmission fluid temperature
  ]),
  ...observations("Porsche", "911", "a0d6127ae730d603e97f0e94fb84324adc27cd31", [
    ["7E1.7E9.22102B|f=2020-", [2024, 2025]] // gearbox clutch readings
  ]),
  {
    make: "Porsche", model: "Macan", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Porsche-Macan/blob/e5a102e707f25c88bf1bc3effb031f7ef74420d1/tests/test_cases/2018/commands/7E1.7E9.222102.yaml"
  },
  ...observations("Porsche", "Macan", "97ccef8a78b5326f02f74d8a15ed9f61e503af15", [
    ["7E1.7E9.222104", [2023, 2024, 2025]] // transmission fluid temperature
  ]),
  ...observations("Porsche", "Panamera", "dfbeb62e679aae0a1fd52e7b066c6074a578e1a6", [
    ["7E1.7E9.22102B", [2017, 2026]] // gearbox clutch readings
  ]),
  ...observations("Volkswagen", "Arteon", "ce9287ceb74252af722b9872a5b74ee54c3e10b9", [
    ["7E1.7E9.222104", [2018, 2020, 2021]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Atlas", "9fee00e3e10ff1e40979fbc747671cd44b47491e", [
    ["7E1.7E9.222104", [2018, 2019, 2021, 2022, 2023, 2025, 2026]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Beetle", "7eb0594db82d4af79d3f4c6b9984cc9e7ae6c1cd", [
    ["7E1.223887", [2014]] // transmission controller data
  ]),
  ...observations("Volkswagen", "Caddy", "694f14c05dac1dab627c8f7c91dc002cf5c3f011", [
    ["7E1.7E9.222104", [2021]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Crafter", "d45d9ef275979def3789a91fc5eae31861685516", [
    ["7E1.7E9.222104", [2024]] // transmission fluid temperature
  ]),
  {
    make: "Volkswagen", model: "Golf", years: [2016, 2016], protocol: 6, ecu: "7E9",
    variant: "2.0 TDI · DQ250 DSG",
    source: "https://github.com/mrfixpl/MQB-sniffer/blob/b3df8f0fc9b82b44e2de0d3b8b3a8696f66556a4/README.md#enagaged-gear-from-dsg"
  },
  {
    make: "Volkswagen", model: "Jetta", years: [2021, 2021], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Volkswagen-Jetta/blob/b1e175edf21e1910363c8c6a5d4bf36094e38e8a/tests/test_cases/2021/commands/7E1.7E9.223839.yaml"
  },
  ...observations("Volkswagen", "Jetta", "978bada2a383b6859143262407e1a442866252f5", [
    ["7E1.7E9.22704F", [2014, 2015, 2016, 2019, 2020, 2024, 2025]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Jetta GLI", "bae68f6595ca0be307966e330315b459c312712b", [
    ["7E1.7E9.222104|f=2015-", [2021]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Nivus", "9ae52b3ac2b2d3e5ee3c89158bbcb5dca2cecac3", [
    ["7E1.7E9.222104", [2022]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Passat", "3b56a1b2e7c832f5dc99626d16a6fde70631b22a", [
    ["7E1.7E9.222104", [2015, 2016, 2017, 2018, 2019, 2020, 2022]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Polo", "3375c8ab4f9aaab0f9578af9b81a0c89f356bb35", [
    ["7E1.7E9.222104", [2022]], // transmission fluid temperature
    ["7E1.7E9.223887", [2021]] // transmission controller data
  ]),
  ...observations("Volkswagen", "T-Cross", "c60a236752b9ae697e5143765d4843a44ce2c092", [
    ["7E1.7E9.222104", [2020, 2022, 2024, 2025]], // transmission fluid temperature
    ["7E1.223887", [2021]] // transmission controller data
  ]),
  ...observations("Volkswagen", "T-Roc", "033893a68aab4dd8b9de7d6369fff3c1a00244e1", [
    ["7E1.7E9.222104", [2021, 2022, 2023]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Taos", "b90deb94321c80149efee68473905eb023023208", [
    ["7E1.222104", [2022, 2023, 2024, 2025]] // transmission fluid temperature
  ]),
  {
    make: "Volkswagen", model: "Tiguan", years: [2018, 2018], protocol: 6, ecu: "7E9",
    variant: "DSG",
    source: "https://github.com/OBDb/Volkswagen-Tiguan/blob/8bd4b1aee58345e7ef1d654ea1107db71a846fa3/tests/test_cases/2018/commands/7E1.222104.yaml"
  },
  ...observations("Volkswagen", "Tiguan", "a0ff41b301a7545ff660bea097835af415fef3a4", [
    ["7E1.7E9.22704E|fc=1,c=17", [2019, 2020, 2022, 2024]], // transmission fluid temperature
    ["7E1.222104", [2023]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Touareg", "5dd424675451b1009e39b0044b5acd7e6439aa39", [
    ["7E1.7E9.222104", [2019, 2022]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Touran", "d399a29b8e51b68b501869e2fb8004a52cc1235e", [
    ["7E1.7E9.222104", [2020]] // transmission fluid temperature
  ]),
  ...observations("Volkswagen", "Transporter", "c8c18f2be1b395446e40fedfb864fb830a0a1b9c", [
    ["7E1.7E9.222104", [2024]], // transmission fluid temperature
    ["7E1.7E9.223887", [2019]] // transmission controller data
  ]),
  ...observations("Volkswagen", "Virtus", "aba07f603fe1fbb3d54312d0da5df38cb18af4c7", [
    ["7E1.223887", [2022, 2024, 2026]] // transmission controller data
  ])
];
