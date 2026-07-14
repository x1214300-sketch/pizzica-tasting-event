(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TastingLogic = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DIMENSIONS = ["fruit", "citrus", "floral", "tea", "umami", "sparkling", "aged"];
  var WEIGHTS = {
    "果香": { fruit: 3 }, "葡萄香": { fruit: 3 }, "柑橘香": { citrus: 3 },
    "米香": { umami: 3 }, "花香": { floral: 3 }, "茶香": { tea: 3 },
    "蜜香": { fruit: 2, aged: 1 }, "草本香": { tea: 1, citrus: 1 },
    "乳酸香": { floral: 1, umami: 1 }, "熟成香": { aged: 3 },
    "清爽": { citrus: 2 }, "圓潤": { floral: 1, umami: 1 },
    "柔順": { floral: 2 }, "醇厚": { umami: 2, aged: 1 },
    "微氣泡": { sparkling: 2 }, "氣泡明顯": { sparkling: 3 },
    "甜味": { fruit: 2 }, "酸味": { citrus: 2, sparkling: 1 },
    "苦味": { tea: 2 }, "旨味": { umami: 3 }, "澀味": { tea: 2, aged: 1 }
  };

  var PROFILES = {
    fruit: {
      titlesZh: ["水蜜桃系療癒", "蜜果系溫柔", "果香系明亮"],
      titlesJa: ["桃の香りをまとう癒やしの", "蜜果のようにやさしい", "果実の光をまとう"],
      descriptionsZh: ["你捕捉到酒裡柔甜而明亮的一面，今天的味覺像熟果般溫暖可親。", "你的感受帶著自然甜香，讓這杯酒多了一份輕鬆愉快的表情。", "你很享受果實般飽滿的香甜，這份感受讓人自然想靠近。", "你喝見了酒中柔和甜美的線條，像午後陽光一樣令人放鬆。"],
      descriptionsJa: ["お酒の中にある、やわらかな甘さと明るい表情を見つけました。熟した果実のように親しみやすい感性です。", "自然な甘い香りを受け取り、この一杯に軽やかで楽しい表情を見つけています。", "果実のようなふくらみのある甘さを楽しむ、思わず近づきたくなる感性です。", "お酒の中のやさしく甘い輪郭を見つけました。午後の光のように心がほどける感覚です。"]
    },
    citrus: {
      titlesZh: ["柑橘系清新", "晴空系爽朗", "透明感系輕快"],
      titlesJa: ["柑橘の風を感じる爽やかな", "晴れ空のように朗らかな", "透明感あふれる軽やかな"],
      descriptionsZh: ["你特別感受到俐落酸香與清透感，味覺像迎著風一樣自在。", "你喜歡明快乾淨的節奏，讓酒中的酸度顯得格外有精神。", "你喝見了清爽輪廓與明亮尾韻，整體感受輕巧而有朝氣。", "你捕捉到柑橘般的閃亮感，像為這杯酒打開一扇清新的窗。"],
      descriptionsJa: ["きれいな酸と透明感をしっかり受け取り、風を感じるように自由な味わい方です。", "明るくすっきりしたリズムを好み、お酒の酸をいきいきと感じています。", "爽やかな輪郭と明るい余韻を見つけた、軽快で元気な感性です。", "柑橘のようなきらめきを捉え、この一杯に爽やかな窓を開きました。"]
    },
    floral: {
      titlesZh: ["花香系優雅", "春風系柔和", "花園系細膩"],
      titlesJa: ["花の余韻をまとう優雅な", "春風のようにやわらかな", "花園の気配を感じる繊細な"],
      descriptionsZh: ["你感受到香氣與口感間柔和的連結，味覺帶著舒展而優雅的節奏。", "你很會欣賞細緻香氣與柔順口感，讓這杯酒顯得格外從容。", "你捕捉到花香般輕柔的層次，感受細膩而充滿餘韻。", "你喜歡圓潤柔和的表情，像春風輕輕展開這杯酒的香氣。"],
      descriptionsJa: ["香りと口当たりのやわらかなつながりを感じる、伸びやかで優雅な感性です。", "繊細な香りとなめらかさを楽しみ、この一杯にゆったりした表情を見つけています。", "花のようにやさしい層を捉えた、余韻豊かな感性です。", "丸くやわらかな表情を好み、春風のように香りをひらいています。"]
    },
    tea: {
      titlesZh: ["茶韻系優雅", "茶席系從容", "葉香系細膩"],
      titlesJa: ["茶の余韻を楽しむ優雅な", "茶席のように穏やかな", "葉の香りを感じる繊細な"],
      descriptionsZh: ["你喝見了茶香、微苦與澀韻交織的層次，感受安定而有深度。", "你欣賞茶葉帶來的細緻輪廓，讓酒與茶的界線顯得很迷人。", "你捕捉到葉香與尾韻的變化，味覺像一席安靜而自在的茶會。", "你特別留意微苦與茶韻的平衡，讓這杯酒展現從容的個性。"],
      descriptionsJa: ["茶の香り、ほろ苦さ、渋みが重なる層を見つけた、落ち着きと奥行きのある感性です。", "茶葉がつくる繊細な輪郭を楽しみ、お酒とお茶の境目に魅力を感じています。", "葉の香りと余韻の変化を捉えた、静かで心地よい茶席のような味わい方です。", "ほろ苦さと茶の余韻の調和に目を向け、この一杯の穏やかな個性を引き出しています。"]
    },
    umami: {
      titlesZh: ["旨味系沉穩", "米香系包容", "醇厚系可靠"],
      titlesJa: ["旨味を抱く落ち着いた", "米の香りを包み込む", "ふくらみのある頼もしい"],
      descriptionsZh: ["你重視酒體的厚度與米旨層次，感受到的是飽滿而安定的力量。", "你喝見米香與旨味的溫柔骨架，讓這杯酒顯得踏實又有包容感。", "你欣賞圓潤醇厚的風味，味覺像穩穩托住整杯酒的核心。", "你捕捉到酒中飽滿而柔和的旨味，這份感受很有溫度。"],
      descriptionsJa: ["酒の厚みと米の旨味を大切に感じる、ふくらみと安定感のある感性です。", "米の香りと旨味のやさしい骨格を見つけ、この一杯を温かく包み込んでいます。", "丸く豊かな味わいを楽しみ、一杯の中心をしっかり受け止める感性です。", "お酒の中の豊かでやわらかな旨味を捉えた、温度を感じる味わい方です。"]
    },
    sparkling: {
      titlesZh: ["氣泡系活力", "星光系雀躍", "微風系輕盈"],
      titlesJa: ["泡のきらめきを楽しむ元気な", "星のように弾む", "そよ風のように軽やかな"],
      descriptionsZh: ["你很享受氣泡在口中的明快節奏，這杯酒在你的味覺裡充滿活力。", "你捕捉到細緻氣泡帶來的躍動感，感受像星光一樣閃亮。", "你喜歡氣泡與酸度互相呼應的輕盈表情，讓人自然露出笑容。", "你喝見了酒中活潑的一面，每一顆氣泡都像在為味覺鼓掌。"],
      descriptionsJa: ["口の中で弾む泡の明るいリズムを楽しむ、元気いっぱいの感性です。", "繊細な泡が生む躍動感を捉えた、星の光のようにきらめく味わい方です。", "泡と酸が響き合う軽やかな表情を好み、自然と笑顔になる感性です。", "お酒の中の生き生きした一面を見つけ、一粒一粒の泡を楽しんでいます。"]
    },
    aged: {
      titlesZh: ["熟成系深邃", "時光系從容", "琥珀系醇雅"],
      titlesJa: ["熟成の奥行きを味わう", "時の流れを楽しむ穏やかな", "琥珀の余韻をまとう芳醇な"],
      descriptionsZh: ["你留意到時間形成的香氣與厚度，感受沉著而富有故事感。", "你欣賞熟成帶來的悠長變化，像慢慢讀懂一段溫暖的時間。", "你捕捉到深層香氣與醇厚尾韻，讓這杯酒展現豐富故事。", "你享受風味緩緩展開的節奏，感受從容而充滿餘韻。"],
      descriptionsJa: ["時間がつくる香りと厚みに目を向ける、物語を感じる味わい方です。", "熟成がもたらす長い変化を楽しみ、温かな時間をゆっくり読み解いています。", "深い香りと豊かな余韻を捉え、この一杯の物語を引き出しています。", "味わいがゆっくりひらくリズムを楽しむ、余韻に満ちた穏やかな感性です。"]
    }
  };

  var SECONDARY_ZH = {
    fruit: "你也感受到果香甜美的親和力。", citrus: "清新的酸香讓整體更有光采。",
    floral: "柔和花香為感受添上優雅線條。", tea: "茶韻讓風味多了一層細緻變化。",
    umami: "米香與旨味穩穩托住整體。", sparkling: "氣泡為這份感受加入輕快節奏。",
    aged: "熟成氣息讓餘韻更顯悠長。"
  };
  var SECONDARY_JA = {
    fruit: "果実の甘い親しみやすさも感じています。", citrus: "爽やかな酸が全体に明るさを添えています。",
    floral: "やわらかな花の香りが優雅な輪郭を描いています。", tea: "茶の余韻が繊細な変化を加えています。",
    umami: "米の香りと旨味が全体をやさしく支えています。", sparkling: "泡が軽やかなリズムを添えています。",
    aged: "熟成の気配が余韻をゆっくり伸ばしています。"
  };
  var CLOSINGS_ZH = ["這就是你今天獨一無二的風味視角。", "謝謝你讓這杯酒多了一種值得分享的表情。", "你的感受，正是這場品飲最有趣的一部分。"];
  var CLOSINGS_JA = ["これが今日のあなただけの味わいの視点です。", "この一杯に、分かち合いたくなる新しい表情を見つけてくれました。", "あなたの感じ方こそ、今日のテイスティングの楽しい魅力です。"];
  var SUMMARY_COPY = {
    fruit: {
      zh: ["整場品飲中，你一次次注意到果香與甜美的輪廓。你的味覺很享受酒裡溫暖、親切而明亮的表情。", "跨過不同酒款後，果實般的香甜仍最常吸引你的注意。這份感受讓整場品飲充滿柔和光采。"],
      ja: ["テイスティング全体を通して、果実の香りとやさしい甘さを何度も感じています。温かく親しみやすい表情を楽しむ感性です。", "異なるお酒を味わっても、果実のような甘い香りがいちばん心に残りました。やわらかな光を感じる味わい方です。"]
    },
    citrus: {
      zh: ["整場品飲中，你最常被清新的酸香與透明感吸引。你的味覺喜歡明快、俐落又充滿朝氣的節奏。", "跨過不同酒款後，清爽輪廓始終是你注意的焦點。你為每杯酒找到一扇明亮的窗。"],
      ja: ["テイスティング全体を通して、爽やかな酸と透明感に強く惹かれています。明るく軽快なリズムを楽しむ感性です。", "異なるお酒の中でも、すっきりした輪郭が心に残りました。一杯ごとに明るい窓を見つける味わい方です。"]
    },
    floral: {
      zh: ["整場品飲中，你特別重視花香、柔順與細緻層次。你的味覺會慢慢欣賞香氣展開的優雅節奏。", "跨過不同酒款後，柔和與細膩仍是你最熟悉的風味語言。你讓每杯酒都多了一點春風般的餘韻。"],
      ja: ["テイスティング全体を通して、花の香り、なめらかさ、繊細な層を大切に感じています。香りがひらく優雅なリズムを楽しむ感性です。", "異なるお酒を味わっても、やわらかさと繊細さがあなたの大切な味わいの言葉でした。春風のような余韻を見つけています。"]
    },
    tea: {
      zh: ["整場品飲中，你持續捕捉茶香、微苦與澀韻的細緻變化。你的味覺喜歡在安靜的層次裡慢慢發現故事。", "跨過不同酒款後，茶韻仍是你最常留意的線索。你很享受酒與茶之間若隱若現的迷人邊界。"],
      ja: ["テイスティング全体を通して、茶の香り、ほろ苦さ、渋みの繊細な変化を感じています。静かな層の中に物語を見つける感性です。", "異なるお酒の中でも、茶の余韻が大切な手がかりでした。お酒とお茶の間にある繊細な境目を楽しんでいます。"]
    },
    umami: {
      zh: ["整場品飲中，你最常感受到米香、旨味與酒體厚度。你的味覺喜歡飽滿、圓潤而能穩穩托住整體的力量。", "跨過不同酒款後，米旨與醇厚感成為你最清楚的風味主線。你喝見了每杯酒溫暖而踏實的核心。"],
      ja: ["テイスティング全体を通して、米の香り、旨味、酒の厚みをしっかり感じています。豊かで丸く、全体を支える力を楽しむ感性です。", "異なるお酒の中でも、米の旨味とふくらみがはっきりした軸になりました。一杯ごとの温かく確かな中心を見つけています。"]
    },
    sparkling: {
      zh: ["整場品飲中，你特別享受氣泡與酸度帶來的躍動感。你的味覺喜歡輕快、明亮而讓人自然微笑的節奏。", "跨過不同酒款後，氣泡感仍最能點亮你的感受。你讓整場品飲像星光一樣充滿活力。"],
      ja: ["テイスティング全体を通して、泡と酸が生む躍動感を楽しんでいます。軽やかで明るく、自然と笑顔になるリズムを好む感性です。", "異なるお酒を味わっても、泡の感覚があなたの気持ちをいちばん明るくしました。星の光のように元気な味わい方です。"]
    },
    aged: {
      zh: ["整場品飲中，你持續留意熟成香、厚度與悠長餘韻。你的味覺喜歡時間慢慢形成的深度與故事感。", "跨過不同酒款後，熟成與深層香氣成為你最鮮明的線索。你很享受風味緩緩展開的從容節奏。"],
      ja: ["テイスティング全体を通して、熟成の香り、厚み、長い余韻を感じています。時間がつくる奥行きと物語を楽しむ感性です。", "異なるお酒の中でも、熟成と深い香りがはっきりした手がかりでした。味わいがゆっくりひらく穏やかなリズムを楽しんでいます。"]
    }
  };

  function hashSeed(value) {
    var h = 2166136261;
    for (var i = 0; i < String(value).length; i += 1) {
      h ^= String(value).charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededIndex(seed, salt, length) {
    if (!length) return 0;
    return hashSeed(String(seed) + ":" + salt) % length;
  }

  function sanitizeOther(value, maxLength) {
    return String(value || "")
      .replace(/[<>`]/g, "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLength || 40);
  }

  function scoreAnswers(answers) {
    var scores = {};
    DIMENSIONS.forEach(function (key) { scores[key] = 0; });
    ["aroma", "mouthfeel", "taste"].forEach(function (group) {
      (answers[group] || []).forEach(function (option) {
        var weights = WEIGHTS[option] || {};
        Object.keys(weights).forEach(function (key) { scores[key] += weights[key]; });
      });
    });
    return scores;
  }

  function rankDimensions(scores, seed) {
    return DIMENSIONS.slice().sort(function (a, b) {
      if (scores[b] !== scores[a]) return scores[b] - scores[a];
      return hashSeed(seed + ":tie:" + a) - hashSeed(seed + ":tie:" + b);
    });
  }

  function createFeedback(answers, animal, seed) {
    var scores = scoreAnswers(answers);
    var ranked = rankDimensions(scores, seed || "tasting");
    var primary = ranked[0];
    var secondary = ranked[1];
    var profile = PROFILES[primary];
    var titleIndex = seededIndex(seed, "title", profile.titlesZh.length);
    var descIndex = seededIndex(seed, "description", profile.descriptionsZh.length);
    var closeIndex = seededIndex(seed, "closing", CLOSINGS_ZH.length);
    return {
      animalId: animal.id,
      animalName: animal.name,
      animalNameJa: animal.nameJa,
      emoji: animal.emoji,
      primary: primary,
      secondary: secondary,
      scores: scores,
      titleZh: profile.titlesZh[titleIndex] + animal.name,
      titleJa: profile.titlesJa[titleIndex] + animal.nameJa,
      bodyZh: profile.descriptionsZh[descIndex] + SECONDARY_ZH[secondary] + CLOSINGS_ZH[closeIndex],
      bodyJa: profile.descriptionsJa[descIndex] + SECONDARY_JA[secondary] + CLOSINGS_JA[closeIndex]
    };
  }

  function mergeAnswers(records) {
    var combined = { aroma: [], mouthfeel: [], taste: [], other: { aroma: "", mouthfeel: "", taste: "" } };
    (records || []).forEach(function (record) {
      var answers = record.answers || record;
      ["aroma", "mouthfeel", "taste"].forEach(function (group) {
        combined[group] = combined[group].concat(answers[group] || []);
      });
    });
    return combined;
  }

  function createSummaryFeedback(records, animal, seed) {
    var combined = mergeAnswers(records);
    var base = createFeedback(combined, animal, seed || "summary");
    var summary = SUMMARY_COPY[base.primary];
    var copyIndex = seededIndex(seed, "summary", summary.zh.length);
    return Object.assign({}, base, {
      isSummary: true,
      wineCount: records.length,
      titleZh: "今日總結・" + base.titleZh,
      titleJa: "本日の総合タイプ・" + base.titleJa,
      bodyZh: summary.zh[copyIndex] + SECONDARY_ZH[base.secondary] + "這就是你今天完整而獨特的風味足跡。",
      bodyJa: summary.ja[copyIndex] + SECONDARY_JA[base.secondary] + "これが今日のあなただけの、ひとつにつながった味わいの足跡です。"
    });
  }

  function validateAnswers(answers) {
    var missing = [];
    ["aroma", "mouthfeel", "taste"].forEach(function (group) {
      if (!answers[group] || answers[group].length === 0) missing.push(group);
    });
    return { valid: missing.length === 0, missing: missing };
  }

  return {
    DIMENSIONS: DIMENSIONS,
    PROFILES: PROFILES,
    sanitizeOther: sanitizeOther,
    scoreAnswers: scoreAnswers,
    createFeedback: createFeedback,
    mergeAnswers: mergeAnswers,
    createSummaryFeedback: createSummaryFeedback,
    validateAnswers: validateAnswers,
    hashSeed: hashSeed
  };
});
