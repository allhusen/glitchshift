// Each entry identifies a candidate from a published gearbox data read on that model year.
// Protocols 6 and 7 require a negotiated 500 kbit/s bus with 11- and 29-bit IDs,
// respectively. OBDb samples record frame IDs and payloads, but do not report the bitrate.
export const profiles = [
  {
    make: "Alfa Romeo", model: "Giulia", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Alfa-Romeo-Giulia/blob/b9137195dc63fc03fa70d2f707c37fb34003af0b/tests/test_cases/2018/commands/7E1.7E9.2204FE.yaml"
  },
  {
    make: "Audi", model: "A5", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Audi-A5/blob/66d7387cfa9dcb73e0b7b5fb41187f4fa31eb0ff/tests/test_cases/2018/commands/7E1.7E9.222104.yaml"
  },
  {
    make: "Audi", model: "Q5", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Audi-Q5/blob/834b2668c6a19fb161e304e24949ff65f2b33016/tests/test_cases/2018/commands/7E1.7E9.222104.yaml"
  },
  {
    make: "Fiat", model: "500X", years: [2022, 2022], protocol: 7, ecu: "18DAF118",
    source: "https://github.com/OBDb/Fiat-500X/blob/e7ecf9a51cbc313e53f9f6aa5b67b9ffd5a36b75/tests/test_cases/2022/commands/DA18.221D12.yaml"
  },
  {
    make: "Land Rover", model: "Defender", years: [2023, 2023], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Land-Rover-Defender/blob/43f7b6c83603754936a4b9d5d1554587f157041b/tests/test_cases/2023/commands/7E1.221F12%7Cf%3D2020-.yaml"
  },
  {
    make: "Land Rover", model: "Range Rover", years: [2017, 2017], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Land-Rover-Range-Rover/blob/1fa2a6276cb920490ae85c5cd37d1feab8b6f738/tests/test_cases/2017/commands/7E1.7E9.221E69.yaml"
  },
  {
    make: "Mercedes-Benz", model: "C-Class", years: [2015, 2015], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Mercedes-Benz-C-Class/blob/0c433cfb97fb85a6af4e86763c7e54c510506e91/tests/test_cases/2015/commands/7E1.7E9.220234.yaml"
  },
  {
    make: "Peugeot", model: "3008", years: [2019, 2019], protocol: 6, request: "6A9", ecu: "689",
    variant: "ATN8 automatic",
    source: "https://github.com/OBDb/Peugeot-3008/blob/a5d2b645e9d1081246ed9e972bc5f9923ca90d01/tests/test_cases/2019/commands/6A9.689.22D750%7Cfc%3D1.yaml"
  },
  {
    make: "Porsche", model: "Macan", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Porsche-Macan/blob/e5a102e707f25c88bf1bc3effb031f7ef74420d1/tests/test_cases/2018/commands/7E1.7E9.222102.yaml"
  },
  {
    make: "SEAT", model: "Leon", years: [2019, 2019], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/SEAT-Leon/blob/1275f45aebbb145f24209e1dd31e6fd57e928035/tests/test_cases/2019/commands/7E1.7E9.22381D.yaml"
  },
  {
    make: "Škoda", model: "Octavia", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Skoda-Octavia/blob/3dbebdd2bdfa7aadca24ea84ebcf4f2ba234f486/tests/test_cases/2018/commands/7E1.7E9.223887.yaml"
  },
  {
    make: "Volkswagen", model: "Golf", years: [2016, 2016], protocol: 6, ecu: "7E9",
    variant: "2.0 TDI · DQ250 DSG",
    source: "https://github.com/mrfixpl/MQB-sniffer/blob/b3df8f0fc9b82b44e2de0d3b8b3a8696f66556a4/README.md#enagaged-gear-from-dsg"
  },
  {
    make: "Volkswagen", model: "Jetta", years: [2021, 2021], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Volkswagen-Jetta/blob/b1e175edf21e1910363c8c6a5d4bf36094e38e8a/tests/test_cases/2021/commands/7E1.7E9.223839.yaml"
  },
  {
    make: "Volkswagen", model: "Tiguan", years: [2018, 2018], protocol: 6, ecu: "7E9",
    variant: "DSG",
    source: "https://github.com/OBDb/Volkswagen-Tiguan/blob/8bd4b1aee58345e7ef1d654ea1107db71a846fa3/tests/test_cases/2018/commands/7E1.222104.yaml"
  }
];
