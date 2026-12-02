/* Post-Fire Planting Guide — inputs with sources (see SOURCES / REFERENCES). */
(function (root) {
  'use strict';

  // Fire severity classes and field ash loads (Santín et al., 2015; classes after Chafer et al., 2004, as cited there)
  const SEVERITY = {
    low:  { load: 6.0,  se: 0.7, santin: 'low' },      // ground and understorey (<0.5 m) burnt, canopy unaffected
    mid:  { load: 15.9, se: 0.9, santin: 'high' },     // understorey (<4 m) consumed, canopy scorched
    high: { load: 34.2, se: 2.1, santin: 'extreme' },  // all fuels consumed, including stems <1 cm thick
  };

  // EC of ash extract converted to ash:water 1:5 (dS/m). Santín et al. (2015) measured at 1:20, so x4: if the dissolved salt
  // is the same at both ratios, EC is inversely proportional to the water used (Richards, 1954, p. 13; close for chloride
  // salts, less exact for sulfate and carbonate salts).
  const ASH_EC = {
    wildfire: [0.0433 * 4, 0.0564 * 4], // Santín 2015 ash extracts 43.3–56.4 µS/cm (1:20)
    salty: 3.2 * 4,                      // Californian wildfire ash up to 3200 µS/cm (Plumlee 2007; Hageman 2008, as cited in Santín 2015)
    firewood: 33.0,                      // firewood ash, Neina et al. (2020); same worst case as the team's simulator
  };

  // Root-zone geometry: the team's tray cell, soil 4.4 cm deep
  // Pore space: total porosity of 19 Korean commercial horticultural substrates was 89.19–94.05% (Kim & Kim, 2010);
  // the lowest value is used, which gives the highest (most cautious) EC.
  const GEOM = { depth: 4.4, porosity: 0.89, ratio: 5 };

  // Team measurement 13 Nov: soil-water pH of tray soil after the experiment (two meters averaged)
  const PH_MEAS = { loads: [0, 1.492, 3.979, 8.542], ph: [5.825, 5.67, 7.17, 7.78] };
  const PH_DEFAULT = 4.6;   // median pH(H2O) 4.64 of Korean forest soils graded 'adequate' for acidification sensitivity (65 monitoring plots; 'severe' grade 4.02) (Lee & Koo, 2020)

  // Crops: barley and its relatives in the tribe Triticeae with both salt-tolerance and pH data.
  // a = threshold ECe (dS/m), ec0 = ECe at 0% yield; pH ranges from FAO ECOCROP (optimal / absolute)
  const CROPS = [
    // Barley pH: no height difference across the tray soils we measured (pH 5.67–7.78, p = 0.47), so that range, widened to the
    // 0.1 pH precision of the input (5.6–7.8), is the 100% band. Outside it, growth falls over the same 0.5 pH units that
    // FAO Ecocrop uses for barley (Ecocrop: best 6.5–7.5, limits 6.0–8.0).
    { id: 'barley', ko: '보리', en: 'Barley', sci: 'Hordeum vulgare', a: 8.0, ec0: 28, salt: 'FAO 29', ph: [5.6, 7.8], phAbs: [5.1, 8.3], phEco: [6.5, 7.5], phAbsEco: [6.0, 8.0], phTeam: true, germ: true, measured: true, use: 'grain' },
    { id: 'wheat', ko: '밀', en: 'Wheat', sci: 'Triticum aestivum', a: 6.0, ec0: 20, salt: 'FAO 29', ph: [6.0, 7.0], phAbs: [5.5, 8.5], germ: true, use: 'grain' },
    { id: 'durum', ko: '듀럼밀', en: 'Durum wheat', sci: 'Triticum durum', a: 5.7, ec0: 24, salt: 'FAO 29', ph: [6.0, 7.0], phAbs: [5.5, 8.5], use: 'grain' },
    { id: 'rye', ko: '호밀', en: 'Rye', sci: 'Secale cereale', a: 11.4, ec0: 11.4 + 100 / 10.8, salt: 'Maas 1990', ph: [5.5, 6.0], phAbs: [4.5, 8.0], use: 'grain' },
    { id: 'tallwg', ko: '키 큰 위트그라스', en: 'Tall wheatgrass', sci: 'Agropyron elongatum', a: 7.5, ec0: 31, salt: 'FAO 29', ph: [6.5, 8.0], phAbs: [6.0, 8.5], use: 'cover' },
    { id: 'fairwg', ko: '페어웨이 크레스티드 위트그라스', en: 'Fairway crested wheatgrass', sci: 'Agropyron cristatum', a: 7.5, ec0: 22, salt: 'FAO 29', ph: [5.5, 6.5], phAbs: [4.0, 8.5], use: 'cover' },
    { id: 'stdwg', ko: '스탠더드 크레스티드 위트그라스', en: 'Standard crested wheatgrass', sci: 'Agropyron desertorum', a: 3.5, ec0: 28, salt: 'FAO 29', ph: [5.8, 6.5], phAbs: [5.3, 7.0], use: 'cover' },
  ];
  const GERM_LIMIT = 4.0;      // barley and wheat: ECe should not exceed 4–5 dS/m at germination (FAO 29, Table 4 note 4)
  const YIELD_LINES = [90, 50]; // yield-potential columns of FAO 29 Table 4

  // Elemental sulfur to lower soil pH, lb per 1000 ft² mixed into the top 6 in (Oklahoma State University Extension)
  const SULFUR_LB = { sandy: { 0.5: 6, 1: 12, 1.5: 18, 2: 24 }, loam: { 0.5: 10, 1: 20, 1.5: 30, 2: 40 }, clay: { 0.5: 15, 1: 30, 1.5: 45, 2: 60 } };
  const LB_PER_1000FT2_TO_G_PER_M2 = 453.59237 / 92.90304;   // unit conversion

  // Limestone to raise soil pH to 6.5, lb/acre, from the current pH (Ippolito & Bauder, 2021, Table 2).
  // Rows: sandy loams / silt loams / silty clay loams; light-coloured (1% OM) and dark-coloured (2.5% OM) soils.
  // pH 6.5 needs none (it is the table's target). Amounts to a lower target T are L(start) − L(T).
  const LIME_LB_ACRE = {
    start: [4.5, 5.0, 5.5, 6.0, 6.5],
    sandy: { light: [4000, 3000, 2000, 500, 0], dark: [6000, 5000, 3000, 1000, 0] },
    loam:  { light: [6000, 5000, 3000, 1000, 0], dark: [8000, 6000, 4000, 2000, 0] },
    clay:  { light: [8000, 7000, 5000, 2000, 0], dark: [10000, 8000, 6000, 3000, 0] },
  };
  const LIME_TARGET_MAX = 6.5;
  const LB_PER_ACRE_TO_G_PER_M2 = 453.59237 / 4046.8564224;  // unit conversion

  // Team experiment (barley). Shown first on the result screen, before any literature value.
  const TEAM = {
    trays: {
      p: 0.47,                                   // ash effect on height, two-way ANOVA (ash x set, Type II), 6 Nov, 46 plants
      doses: [0, 0.1725, 0.46, 0.9875],          // ash per cell (g), measured: 1/4 of the 32 g-soil amounts
      loads: PH_MEAS.loads,                      // the same doses in Mg/ha
      rel: [100, 101, 84, 124],                  // height vs no ash (%): log(height) = ash level + set, least squares
      ci: [null, [63, 161], [53, 134], [74, 208]],   // 95% CI of rel
      sprouted: [13, 13, 14, 10], seeds: 18,     // most plants counted on any day, sets 1 + 2 (9 seeds each)
      pSprout: 0.25,                             // ash effect on sprouting, logistic regression with set
      days: 14,                                  // set 1: 14 days, set 2: 11 days
    },
    // pots (11 cm, sown 11 Nov, measured 25 Nov): the control and 5.70 g pots did not sprout, so there is no comparison
    pots: [
      { g: 0, load: 0, sprouted: 0, h: [] },
      { g: 5.70, load: 6.0, sprouted: 0, h: [] },
      { g: 15.11, load: 15.9, sprouted: 3, h: [6.1, 5.0, 2.5] },
      { g: 32.49, load: 34.2, sprouted: 1, h: [4.8] },
    ],
    potSeeds: 3, potDays: 14,
  };

  const SOURCES = [
    { item: { ko: '산불 세기별 쌓인 재의 양', en: 'Fire severity classes and ash loads' }, value: '6.0 · 15.9 · 34.2 Mg/ha', src: 'Santín et al. (2015); classes of Chafer et al. (2004), as cited there' },
    { item: { ko: '보통 산불 재의 EC (1:20을 1:5로 환산)', en: 'Wildfire ash EC (1:20 → 1:5)' }, value: '0.17–0.23 dS/m', src: 'Santín et al. (2015); ×4 for 1:5 (Richards, 1954)' },
    { item: { ko: '염분이 많은 산불 재의 EC', en: 'EC of salty wildfire ash' }, value: '12.8 dS/m', src: 'Plumlee et al. (2007), Hageman et al. (2008), as cited in Santín et al. (2015); ×4' },
    { item: { ko: '땔감 재의 EC (가장 나쁜 경우)', en: 'Firewood ash EC (worst case)' }, value: '33 dS/m', src: 'Neina et al. (2020)' },
    { item: { ko: '뿌리가 있는 깊이 · 흙 속 빈틈 비율', en: 'Root-zone depth · pore space' }, value: '4.4 cm · 0.89', src: { ko: '팀 모종판 칸; 국내 시판 상토 19종 총공극률의 최솟값 (Kim & Kim, 2010)', en: "Team's tray cell; lowest total porosity of 19 Korean commercial substrates (Kim & Kim, 2010)" } },
    { item: { ko: '재 때문에 오르는 흙 pH', en: 'Soil pH rise with ash' }, value: '+0.24 per Mg/ha (0–8.5)', src: { ko: '팀 실험값 (11/13, 실험이 끝난 모종판 흙)', en: 'Team measurement (13 Nov, tray soil after the experiment)' } },
    { item: { ko: '흙 pH 기본값 (산성화 민감도 \'적정\' 등급 산림 흙의 중앙값)', en: 'Default soil pH (median of forest soils graded "adequate" for acidification sensitivity)' }, value: '4.6', src: 'Lee & Koo (2020)' },
    { item: { ko: '작물별로 염분에 견디는 정도 (덜 자라기 시작하는 EC · 자라지 못하는 EC)', en: 'Crop salt tolerance (threshold · 0% EC)' }, value: { ko: '작물마다 달라요 (작물 상세 창)', en: 'shown on each crop' }, src: 'Ayers & Westcot (1985); Maas (1990)' },
    { item: { ko: '보리의 알맞은 pH', en: 'Barley pH range' }, value: { ko: '5.6–7.8 (자랄 수 있는 pH 5.1–8.3)', en: '5.6–7.8 (can grow at 5.1–8.3)' }, src: { ko: '팀 실험값 (모종판 흙 pH 5.67–7.78에서 보리 키 차이 없음, p = 0.47, 소수 첫째 자리로 넓혀 씀); 줄어드는 폭 0.5는 FAO Ecocrop과 같게', en: 'Team measurements (no barley height difference at tray soil pH 5.67–7.78, p = 0.47, widened to 0.1); 0.5-unit drop-off as in FAO Ecocrop' } },
    { item: { ko: '작물별 알맞은 pH', en: 'Crop pH ranges' }, value: { ko: '작물마다 달라요 (작물 상세 창)', en: 'shown on each crop' }, src: 'FAO Ecocrop; Hijmans (2021)' },
    { item: { ko: 'pH에 따른 생장 (적합도)', en: 'Growth response to pH (suitability)' }, value: { ko: '알맞은 범위에서 100%, 한계에서 0%, 그 사이는 일정하게 줄어요', en: '100% in the best range, 0% at the limits, straight line between' }, src: 'Ramirez-Villegas et al. (2013); Hijmans (2021)' },
    { item: { ko: '염분과 pH를 함께 따지는 방법', en: 'Combining salt and pH' }, value: { ko: '더 불리한 쪽을 따라요 (최소율의 법칙)', en: 'the more limiting one (law of the minimum)' }, src: 'Van der Ploeg et al. (1999); Hijmans (2021)' },
    { item: { ko: '석회 양 (pH 6.5까지 올릴 때)', en: 'Lime rates (to pH 6.5)' }, value: { ko: '흙 종류와 색깔에 따른 표 (모래흙 = 사양토, 양토 = 미사질양토, 점토 = 미사질식양토)', en: 'table by texture and colour (sandy = sandy loam, loam = silt loam, clay = silty clay loam)' }, src: 'Ippolito & Bauder (2021)' },
    { item: { ko: '싹이 틀 때 견디는 EC (보리 · 밀)', en: 'EC limit at germination (barley, wheat)' }, value: '4–5 dS/m', src: 'Ayers & Westcot (1985), Table 4 note 4' },
    { item: { ko: '황 양', en: 'Sulfur rates' }, value: { ko: '흙 종류에 따른 표', en: 'table by soil texture' }, src: 'Oklahoma State University Extension (n.d.)' },
    { item: { ko: '정확한 석회 양을 정하는 방법 (완충 pH 검사)', en: 'Exact lime rate from a buffer pH test' }, value: '—', src: 'Hannan (n.d.); Ippolito & Bauder (2021)' },
    { item: { ko: '보리 실험값', en: 'Barley measurements' }, value: { ko: '모종판 46포기 · 화분 4개', en: '46 tray plants · 4 pots' }, src: { ko: '팀 기록표', en: 'Team record sheet' } },
    { item: { ko: '재 양에 따른 보리 키 (재가 없는 칸 = 100%)', en: 'Barley height by ash dose (no ash = 100%)' }, value: { ko: '1.5 · 4.0 · 8.5 Mg/ha에서 101 · 84 · 124% (차이 없음, p = 0.47)', en: '101, 84 and 124% at 1.5, 4.0 and 8.5 Mg/ha (no difference, p = 0.47)' }, src: { ko: '팀 기록표 (11/6, 46포기); log(키) = 재 수준 + 세트로 계산한 값과 95% 신뢰구간, 이원분산분석', en: 'Team record sheet (6 Nov, 46 plants); log(height) = ash level + set, with 95% confidence intervals; two-way ANOVA' } },
    { item: { ko: '작물 그림 모양 (전후 비교 화분)', en: 'Crop drawings (before/after pots)' }, value: { ko: '보리: 마디마다 낟알 3개, 긴 까락 · 밀: 굵은 이삭, 까락이 짧거나 없음 · 듀럼밀: 촘촘한 이삭, 아주 긴 까락 · 호밀: 가는 이삭, 짧은 까락, 익으면 자주 고개를 숙임 · 키 큰 위트그라스: 포기로 자람, 좁은 초록~청록색 잎, 길게 곧은 이삭에 낟알이 띄엄띄엄 · 크레스티드 위트그라스: 포기로 자람, 빗 모양 이삭(페어웨이는 잎이 가늘고 이삭이 짧고 넓으며 위로 갈수록 좁아짐, 스탠더드는 이삭이 더 김). 키는 작물마다 다 자랐을 때를 100%로 맞춰 그림', en: 'barley: three grains per node, long awns; bread wheat: thick spike, awns short or absent; durum: dense spike, very long awns; rye: slender spike, short awns, often nodding when ripe; tall wheatgrass: bunchgrass, narrow green to bluish leaves, long erect spike with spaced spikelets; crested wheatgrasses: bunchgrasses with comb-like spikes (fairway: finer leaves, short broad spike tapering at the top; standard: longer spike). Each crop is drawn so its full size reaches 100%' }, src: 'Flora of North America Editorial Committee (2007); Clayton et al. (2006–); Scheinost et al. (2008); Wolf et al. (2024)' },
    { item: { ko: '보리 싹 수 (모종판 · 화분)', en: 'Barley seedlings (trays, pots)' }, value: { ko: '모종판 18알 중 13 · 13 · 14 · 10 (p = 0.25), 화분 3알 중 0 · 0 · 3 · 1', en: 'trays 13, 13, 14 and 10 of 18 (p = 0.25); pots 0, 0, 3 and 1 of 3' }, src: { ko: '팀 기록표; 세트를 함께 넣은 로지스틱 회귀', en: 'Team record sheet; logistic regression with set' } },
  ];

  const REFERENCES = [
    'Ayers, R. S., & Westcot, D. W. (1985). <i>Water quality for agriculture</i> (FAO Irrigation and Drainage Paper No. 29, Rev. 1). Food and Agriculture Organization of the United Nations.',
    'Clayton, W. D., Vorontsova, M. S., Harman, K. T., & Williamson, H. (2006–). <i>GrassBase – The online world grass flora</i>. Royal Botanic Gardens, Kew. https://www.kew.org/data/grasses-db.html',
    'Flora of North America Editorial Committee. (Ed.). (2007). <i>Flora of North America north of Mexico: Vol. 24. Magnoliophyta: Commelinidae (in part): Poaceae, part 1</i>. Oxford University Press.',
    'Food and Agriculture Organization of the United Nations. (n.d.). <i>Ecocrop</i> [Database]. https://ecocrop.apps.fao.org/ecocrop/srv/en/home',
    'Hannan, J. (n.d.). <i>How to change your soil’s pH</i>. Iowa State University Extension and Outreach. https://yardandgarden.extension.iastate.edu/how-to/how-change-your-soils-ph',
    'Hijmans, R. J. (2021). <i>Recocrop: Estimating environmental suitability for plants</i> (Version 0.4-0) [Computer software]. https://github.com/cropmodels/Recocrop',
    'Holland, J. E., White, P. J., Thauvin, J. N., Jordan-Meille, L., Haefele, S., Thomas, C., Goulding, K., & McGrath, S. (2021). Liming impacts barley yield over a wide concentration range of soil exchangeable cations. <i>Nutrient Cycling in Agroecosystems, 120</i>, 131–144. https://doi.org/10.1007/s10705-020-10117-2',
    'Ippolito, J., & Bauder, T. (2021). <i>Changing soil pH</i>. Colorado State University Extension. https://extension.colostate.edu/resource/changing-soil-ph/',
    'Kim, H.-S., & Kim, K.-H. (2010). Evaluation of physio-chemical properties and stability of some commercial horticultural substrates by the European Standard Methods. <i>Korean Journal of Soil Science and Fertilizer, 43</i>(1), 44–50.',
    'Lee, A. L., & Koo, N. (2020). Comparison of soil physicochemical properties according to the sensitivity of forest soil to acidification in the Republic of Korea. <i>Journal of Korean Society of Forest Science, 109</i>(2), 157–168. https://doi.org/10.14578/jkfs.2020.109.2.157',
    'Maas, E. V. (1990). Crop salt tolerance. In K. K. Tanji (Ed.), <i>Agricultural salinity assessment and management</i> (pp. 262–304). American Society of Civil Engineers.',
    'Maas, E. V., & Hoffman, G. J. (1977). Crop salt tolerance — Current assessment. <i>Journal of the Irrigation and Drainage Division, 103</i>(2), 115–134. https://doi.org/10.1061/JRCEA4.0001137',
    'Neina, D., Faust, S., & Joergensen, R. G. (2020). Characterization of charcoal and firewood ash for use in African peri-urban agriculture. <i>Chemical and Biological Technologies in Agriculture, 7</i>, Article 5. https://doi.org/10.1186/s40538-019-0171-2',
    'Oklahoma State University Extension. (n.d.). <i>Acidifying lawns and garden soils in Oklahoma</i>. https://extension.okstate.edu/fact-sheets/acidifying-lawns-and-garden-soils-in-oklahoma',
    'Ramirez-Villegas, J., Jarvis, A., & Läderach, P. (2013). Empirical approaches for assessing impacts of climate change on agriculture: The EcoCrop model and a case study with grain sorghum. <i>Agricultural and Forest Meteorology, 170</i>, 67–78. https://doi.org/10.1016/j.agrformet.2011.09.005',
    'Richards, L. A. (Ed.). (1954). <i>Diagnosis and improvement of saline and alkali soils</i> (Agriculture Handbook No. 60). U.S. Department of Agriculture.',
    'Santín, C., Doerr, S. H., Otero, X. L., & Chafer, C. J. (2015). Quantity, composition and water contamination potential of ash produced under different wildfire severities. <i>Environmental Research, 142</i>, 297–308. https://doi.org/10.1016/j.envres.2015.06.041',
    'Scheinost, P., Tilley, D., Ogle, D., & Stannard, M. (2008). <i>Plant guide for tall wheatgrass (Thinopyrum ponticum)</i>. USDA Natural Resources Conservation Service, Pullman Plant Materials Center. https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_thpo7.pdf',
    'Van der Ploeg, R. R., Böhm, W., & Kirkham, M. B. (1999). On the origin of the theory of mineral nutrition of plants and the law of the minimum. <i>Soil Science Society of America Journal, 63</i>(5), 1055–1062.',
    'Wolf, M., Tilley, D., & Ogle, D. (2024). <i>Plant guide for crested wheatgrass (Agropyron cristatum) and desert wheatgrass (Agropyron desertorum)</i>. USDA Natural Resources Conservation Service, Aberdeen Plant Materials Center. https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_agcr.pdf',
  ];

  const api = { SEVERITY, ASH_EC, GEOM, PH_MEAS, PH_DEFAULT, CROPS, GERM_LIMIT, YIELD_LINES, SULFUR_LB, LB_PER_1000FT2_TO_G_PER_M2,
    LIME_LB_ACRE, LIME_TARGET_MAX, LB_PER_ACRE_TO_G_PER_M2, TEAM, SOURCES, REFERENCES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PFG_DATA = api;
})(typeof window !== 'undefined' ? window : globalThis);
