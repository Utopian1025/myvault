// 维洛拉物资手册。镇民和玩家用的是同一套物品与货架。
// 来源图从作物母株、矿物、林木和动物等自然来源起算，包装与工具作为配套设施单列。
(function(){
  'use strict';
  const PP=window.PP, I=PP.econ.ITEMS, nodes=Object.create(null), goods=Object.create(null);
  const materials={
    kit_oak:['蜂蜡木板','烘干打磨的板材，表面擦过蜂蜡。用于城堡手作。'],
    kit_glass:['吹制玻璃','吹制成形、退火冷却的玻璃件。用于城堡手作。'],
    kit_clay:['陶土','淘洗、练制好的陶泥。用于城堡手作。']
  };
  for(const [id,[name,desc]] of Object.entries(materials))I[id]={name,desc,kind:'material',icon:id};
  if(PP.SPR?.ICONS)Object.assign(PP.SPR.ICONS,{
    kit_oak:['.....kkkk.','...kkyyyok','.kkyyyookk','kyyyookkok','kookkoooyk','kkkooyyokk','koooyookk.','kyyookk...','kookk.....','kkk.......'],
    kit_glass:['...kkkk...','...kBBk...','...kWbk...','..kWBBbk..','.kWBBBbbk.','kBWBBBBbbk','kWBBBBBbbk','kbBBBBbbbk','.kbbbbbbk.','..kkkkkk..'],
    kit_clay:['....kkk...','..kkyookk.','.kyyooook.','.koooookk.','..kkkkkook','.kyooyoook','kyookkkook','kooyooook.','.kooookk..','..kkkk....']
  });
  const services={
    chill:['冬冰木箱','驿站按封签核对批次，箱中垫冰，直接送往铺子的冰槽。','保冷箱送回驿站清洗，果皮菜叶分类堆肥。'],
    fruit:['透气果蔬筐','码头按成熟度分筐，避开挤压，当日分送。','筐子清洗再用，果皮菜叶送去堆肥。'],
    dry:['防潮篷车','干货仓验收批次，装入防潮箱，先到先上架。','洁净纸袋回收，周转箱清洗后返仓。'],
    oven:['面包提篮','出炉架上散热，包上纸，一炉一篮送去柜台。','剩余食品分类处理，提篮退回清洁。'],
    seed:['种子专柜','逐批查验标签和保存条件，分品系装袋入库。','空袋分类回收，多余种子留到下个合适的播期。'],
    sprout:['育苗托盘','核查苗木健康状态，分隔固定后遮阴送达花房。','苗盆清洗再用，修剪的健康枝叶可堆肥。'],
    fragile:['缓冲货架','码头按件验收，护角固定后送到工房取货柜。','先修补再换新，拆下的木件与织物分类再用。'],
    live:['运输活水箱','渔港分箱暂养和配送，活饵与食品分仓。','余饵交回原柜处理，不往自然水域随意放生。'],
    worm:['遮光透气盒','按批分装，遮光运到渔港的活饵架。','回收周转盒，剩余活饵不在野外倾倒。']
  };
  function node(id,name,from,place,role,tool,how,resource){
    if(nodes[id])throw Error('物资重名 '+id);
    nodes[id]={id,name,from,place,role,tool,how,resource};
  }
  function root(id,name,resource,place,role,tool,how){
    node(id,name,[],place,role,tool,how,resource);
  }
  function sell(shop,id,group,price,from,place,role,tool,how,use,transport,extra={}){
    const item=I[id];
    if(!item)throw Error('缺少城市物品 '+id);
    const own=['furn','hat'].includes(item.kind);
    node(id,item.name,from,place,role,tool,how);
    goods[id]={id,shop,name:item.name,group,price:price||item.price,own,use,transport,cap:own?5:shop==='garden'?9:12,...extra};
  }
  // 同一种自然物资可走向不同产业。种苗直接追到保种母株，不把自留种写成闭环。
  const seeds={
    carrot:['隔冬的胡萝卜母株','花伞','伞形花序结籽后分批采下，干燥、脱粒、筛净细小果实。'],
    berry:['结果的草莓母株','红熟草莓','草莓表面一粒粒的小点是瘦果。取出、洗净并干燥，种子在果皮里。商业栽培也常用匍匐茎苗。'],
    corn:['留种玉米母株','饱满果穗','留足隔离距离，挑成熟果穗干燥、脱粒，选出完整籽粒。'],
    sunflower:['向日葵母株','低垂的花盘','待花盘背面变黄变褐，分离饱满籽实。可播种的籽未经炒制。'],
    pumpkin:['南瓜母株','老熟南瓜','从充分成熟的果实取出籽粒，分离瓜瓤，洗净晾干。'],
    tomato:['番茄母株','红熟番茄','分离果肉和种子，去除种子外的胶质，再清洗、干燥。'],
    cabbage:['越冬的结球甘蓝','成熟细荚','留种株越冬后抽薹开花，等细荚成熟，脱粒筛出圆种子。'],
    tulip:['郁金香母球','鳞茎旁的子球','叶片枯黄后起球，分离长在母球旁边的子球，按大小分级。','球根分级盘','球茎'],
    melon:['西瓜母株','有籽西瓜','选有籽品种，取出黑褐色成熟种子，洗去果肉后干燥。'],
    potato:['马铃薯母株','带芽眼块茎','选择健康种薯，按大小与芽眼状态分级。通常种下块茎，不用果实里的真种子。','块茎分选带','种薯'],
    radish:['留种萝卜母株','成熟种荚','留根抽薹开花，收取干荚，破荚筛出褐色种子。'],
    pea:['攀架豌豆母株','干燥豆荚','把豆荚留在株上充分成熟，脱荚筛去破碎和虫蛀的籽粒。'],
    eggplant:['茄子母株','充分老熟的茄果','采比食用时更成熟的茄果，分离扁圆种子，清洗后干燥。'],
    pepper:['彩椒母株','成熟彩椒','沿果实内壁找到胎座，取下米白色种子，摊开干燥。'],
    onion:['越冬洋葱种球','球状花序','让种球抽出花薹，蒴果裂开露出黑籽时分批采种。'],
    wheat:['留种小麦','成熟麦穗','采收并轻柔脱粒，筛去瘪粒、杂草籽和碎粒。留种麦与送磨的食用麦分仓。'],
    rice:['保种稻株','饱满的稻穗','成熟后脱粒、干燥、筛选。种稻要保留稻壳和胚，精白米不能拿来播种。'],
    blueberry:['蓝莓母株','蓝紫色熟果','从熟果里分离细小的种子。实生苗有差异，商业果园常用扦插苗保留品种。'],
    grape:['葡萄母藤','成熟有籽葡萄','从有籽品种取出种子并清洗。实生苗性状不固定，果园多用扦插或嫁接。'],
    lavender:['薰衣草母株','枯黄花穗','从结实的品种收取干燥花穗，轻搓脱出深色小坚果，筛除花屑。'],
    rose:['授粉后的蔷薇属母株','成熟蔷薇果','去掉果肉，取出内含种子的瘦果。实生苗未必像母株，园艺品种常用无性繁殖。'],
    tea:['茶树母株','成熟茶果','在蒴果将开裂时收种，分选饱满茶籽并保湿周转。茶园也常栽插穗苗。','保湿种箱','茶籽']
  };
  for(const [plant,[source,part,process,grader,alias]] of Object.entries(seeds)){
    const p=PP.LIFE.PL[plant], id=p.seed, parent='mother_'+plant;
    root(parent,source,'seed','种质圃','保种员','品系标牌','在阳光、水和土壤的支持下，母株长出'+part+'。不同品系分区管理。');
    const note=alias?'这个游戏把繁殖材料统一收到种子栏。真实栽种用的是'+alias+'。':'游戏中发芽和生长按分钟计，现实受品种、休眠和气候影响。';
    sell('garden',id,['sunflower','tulip','lavender','rose'].includes(plant)?'花卉':(['wheat','rice','corn','pea'].includes(plant)?'粮豆':(['berry','melon','blueberry','grape','tea'].includes(plant)?'果饮':'蔬菜')),0,
      [parent],'留种工场','种苗员',grader||'种子精选筛',process+' 批次检验合格后贴签。',
      '在四季菜园播种，游戏中约 '+PP.econ.CROPS[plant].min+' 分钟成熟。',alias?'sprout':'seed',{plant,note,seasons:p.sea});
  }
  const fruitField={
    carrot:[5,'根菜地','起根叉','叶丛下方的主根膨大，起收后去除泥土和长叶。','两根胡萝卜可以在城堡厨房做浓汤。'],
    tomato:[6,'番茄架','采收剪','番茄藤上开花结果，按果色和运输距离选择采摘时间。','两只番茄配一颗鸡蛋，在厨房做番茄炒蛋。'],
    corn:[9,'玉米地','摘穗台','雌穗的花丝授粉后长出成排籽粒，连穗收获。','磨成面团作鱼饵，也能搭配土豆做浓汤。'],
    cabbage:[7,'甘蓝田','收菜刀','叶片一层层向里合拢，叶球紧实后采收，除去损伤的外叶。','在加工工坊揉菜叶团，也能煮鱼汤。'],
    potato:[6,'薯田','长柄薯叉','地下匍匐茎末端膨大成块茎。挖起后分级，避光储运。','两份土豆可在厨房做土豆泥。'],
    pumpkin:[15,'瓜藤田','采瓜剪','授粉后子房膨大成瓜，成熟后连一小段瓜柄采收。','搭配小麦和鸡蛋烤南瓜派。'],
    melon:[19,'西瓜田','瓜筐','雌花授粉后逐渐长成果实，按品种成熟度采收，垫软层装筐。','配一罐蜂蜜做西瓜冰沙。'],
    berry:[7,'草莓棚','浅果盘','花托膨大成为柔软的红色部分，轻采、浅装，尽快预冷。','烤草莓蛋糕，或做拟饵的红色涂料。']
  };
  for(const [id,[price,place,tool,how,use]] of Object.entries(fruitField)){
    const p=PP.LIFE.PL[id];
    sell('market',id,['berry','melon'].includes(id)?'鲜果':'蔬菜',price,[p.seed],place,'菜农',tool,how,use,id==='berry'?'chill':'fruit',{seasons:p.sea});
  }
  for(const [id,why] of [
    ['sunflower','从挺直的花茎上剪取刚开放的大花盘，去掉下部叶片，放入水桶保鲜。'],
    ['rose','按开放程度选枝，趁凉剪取并修好枝叶，分级扎束保鲜。'],
    ['tulip','在花蕾显色后、完全开放前剪取，按茎长和花色分级。'],
    ['lavender','花穗初开时采下长茎，拣出完整、洁净的穗子扎成小束。']
  ]){
    const p=PP.LIFE.PL[id];
    sell('garden',id,'花礼',I[id].sell+1,[p.seed],'百合花圃','花艺师','采花剪',why,
      '从背包送给伙伴，增加好感。'+(id==='tulip'?'两枝也能在工坊晾成干花束。':''),'sprout',{seasons:p.sea});
  }
  sell('garden','dryflower','花礼',19,['tulip'],'花房干燥室','花艺师','悬挂架','将花枝小束倒挂，避光通风干燥，检查后轻扎成束。干花色泽和形状会与鲜花不同。',
    '可直接送给伙伴，提升好感。','dry');
  for(const [id,name,price,s,how,use] of [
    ['apple','苹果',3,'autumn','苹果花结成果，按果柄、色泽和硬度分批采下。','直接从背包喂给伙伴，补充饱腹与水分。'],
    ['pear','脆梨',5,'autumn','梨树开花授粉后疏去过密幼果，成熟时托住果底采收。','加上桃和蜂蜜，在厨房做桃梨蜜盏。'],
    ['peach','水蜜桃',6,'summer','授粉后子房发育成果实，核逐渐变硬。轻摘、单层摆放防碰伤。','加上梨和蜂蜜，在厨房做桃梨蜜盏。']
  ]){
    root(id+'Tree',name+'树','orchard','花蜜果园','果树师','修枝剪','果树的根吸收水分和矿质，叶片利用阳光制造糖类，枝上形成花芽。');
    sell('market',id,'鲜果',price,[id+'Tree'],'果园分级台','采果员','衬垫果筐',how,use,id==='peach'?'chill':'fruit',{seasons:[s]});
  }
  root('river','水源地','water','山岭水源地','巡护员','水位尺','降水汇入河流和水库，守渠人记录水位，留样检查水质。');
  node('water','饮用水',['river'],'西坡泉眼','守泉人','净水池','守泉人引出山泉，滤净后分批送入镇上的蓄水池。屋檐接的雨水先汇到沉淀池。');
  root('meadow','牧草','herd','向阳牧场','牧草员','长柄镰刀','田间牧草借助阳光和土壤里的水分生长，分区轮牧或收割成饲草。');
  node('rawMilk','生牛乳',['meadow','water'],'奶牛舍','牧场工','挤奶桶','泌乳期奶牛取食配好的日粮并饮水。牛乳收集、检测后立即冷却，由垫冰的马车送往乳坊。');
  sell('market','freshmilk','蛋奶',6,['rawMilk'],'南坡乳坊','乳品工','控温铜釜','乳坊验收生乳，处理后在控温铜釜里进行巴氏杀菌，再迅速冷却并装瓶。','可供咖啡角打奶泡，也能和小麦粉一起做面包。','chill');
  sell('market','henegg','蛋奶',3,['corn','water'],'向阳牧场蛋舍','分级员','照蛋器','蛋鸡吃含玉米等成分的配合饲料。收蛋后用光检查蛋壳和内部品质，称重分级。','可在厨房做番茄炒蛋、松饼和南瓜派。','chill');
  root('nectar','花蜜','orchard','蜜源花田','养蜂人','花期记录本','花朵的蜜腺分泌含糖的花蜜，吸引蜜蜂访花。');
  node('comb','封盖蜜脾',['nectar'],'果园蜂场','养蜂人','活动巢框','蜜蜂采回花蜜，加工并降低水分，把成熟的蜂蜜贮存在巢房中封盖。');
  sell('market','honeyjar','蜂蜜',5,['comb'],'蜂房取蜜间','取蜜员','手摇取蜜桶','保留蜂群所需的蜜，取出剩余成熟蜜脾，去蜡盖、离心取蜜、过滤后装罐。','做桃梨蜜盏、松饼，或在工坊泡蜜玉米。','dry',{seasons:['spring','summer']});
  // 鲜切台取已经交货的成品，分果时不再重复扣一遍原料。
  const fruitCup={...PP.LIFE.DISH.fruitcup.need};
  sell('market','d_fruitcup','鲜果',16,Object.keys(fruitCup),'鲜切台','甜品师','切果刀','清洗鲜果、去核切块，摆进小盏，淋上蜂蜜。','从背包喂给伙伴，或在远行时选作便当。','chill',{
    recipe:{take:fruitCup,reserve:1,batch:{power:3,water:1}},
    note:'每盏用一份脆梨、一份水蜜桃和一份蜂蜜。鲜切台从到货的原料中取用，每样为街坊留一份。果皮留给果园做肥。'
  });
  sell('market','rice','粮食',8,['s_rice'],'河口稻田','稻农','稻镰和连枷','稻株分蘖、抽穗、扬花、灌浆，成熟后收割、脱粒、干燥。','在城堡厨房做饭团，也可以送去工作间。','dry',{seasons:['summer','autumn'],note:'游戏将稻谷作为做饭材料。现实还要去壳、碾米，才有常见的白米。'});
  // 面粉和面包共用同一条制粉路线，支线追到糖源、奶源和天然发酵原料。
  sell('bakery','wheat','粮食',7,['s_wheat'],'风车农场','麦农','割麦镰','麦苗分蘖、抽穗后结出麦粒。收割、脱粒、清理后留下食用麦。','到风车农场磨粉，或在厨房做松饼。','dry',{seasons:['summer','autumn']});
  node('cleanWheat','调质麦粒',['wheat','water'],'城北磨坊','清理工','木筛','把杂质和瘪粒分离，再均匀调节麦粒水分，让麸皮与胚乳更容易分开。');
  sell('bakery','breadflour','粮食',7,['cleanWheat'],'城北磨坊','制粉师','水力石磨','逐次研磨、筛分，把胚乳粉与麸皮、胚芽分开。配粉检验后封袋。','带回厨房配一瓶牧场牛奶，做牧场牛奶面包。','dry',{note:'镇北溪水能带动一整排石磨。风车农场里也能自己动手磨粉。'});
  node('cream','稀奶油',['rawMilk'],'南坡乳坊','乳品工','撇乳勺','利用乳脂和脱脂乳的密度差分离乳脂，得到稀奶油，再经热处理。');
  node('butter','黄油',['cream'],'南坡乳坊','制酪工','搅乳桶','搅打稀奶油，使乳脂聚集，分去酪乳，压制成块。');
  root('cane','甘蔗','sugar','外海南岸蔗田','蔗农','长刀','茎秆储存叶片合成的糖。压榨季采收成熟甘蔗，去叶，尽快送厂。');
  node('sugar','蔗糖',['cane'],'外海南岸糖坊','制糖工','结晶罐','压榨取汁、浓缩结晶，蔗糖封入防潮箱。暮星号用毛料、蜂蜡或木料换回镇上。');
  root('yeast','面包酵母','seed','谷物产区','面点师','原料秤','酵母在自然界中存在。面包师采用经过食品质量检验的面包酵母，帮助面团膨松。');
  node('milkDough','发好的奶面团',['breadflour','freshmilk','yeast'],'三穗后厨','面包师','木面槽','把面粉、牛奶和酵母揉成面团，等内部形成能留住气泡的面筋网络，再分割整形和醒发。');
  sell('bakery','d_milkbread','烘焙',14,['milkDough'],'三穗后厨','面包师','拱顶石炉','醒发后的面团进炉膨胀，表皮逐渐上色，出炉后移至网架散热。','喂伙伴、放进野餐篮，或让伙伴带去远行，顺路捎回两块小饼干。','oven',{note:'游戏的城堡配方只扣麦粉和牛奶，酵母由厨房提供。'});
  sell('bakery','biscuit','烘焙',0,['breadflour','butter','sugar'],'三穗后厨','点心师','饼模','将黄油、糖和麦粉拌匀，压出小饼坯。烤至定形，冷却后包装。','背包里挑一位伙伴，喂它小饼干。','oven');
  sell('bakery','cake','烘焙',0,['breadflour','henegg','sugar','cream'],'三穗后厨','裱花师','打蛋器','打发鸡蛋和糖，拌入麦粉后烘烤。放凉以后用打发的奶油裱花，再冷藏。','在背包里作为特别的零食，提升好感。','chill');
  sell('bakery','honey','饮品',0,['honeyjar','water'],'饮品台','调饮师','量杯','按配方量取蜂蜜和饮用水，搅匀后分装，随单送到取货台。','从背包里喂伙伴，补充水分。','chill');
  root('coffeeBranch','咖啡树','beans','外海云雾山','种植师','遮阴网','镇上的豆来自外海山坡，红果分批成熟。你在咖啡园栽的树归你照料，收成由你作主。');
  node('cherries','成熟咖啡红果',['coffeeBranch'],'咖啡园山坡','采果人','采果篮','逐批采下成熟红果，剔去生果、枝叶和受损果实。');
  node('sunDried','日晒咖啡果',['cherries'],'高架晒场','晒场工','网床','整果摊在通风网床上，翻动，使其均匀干燥，保留干果皮直到脱壳。');
  sell('bakery','coffeeGreen','咖啡',8,['sunDried'],'外海干磨坊','分级员','手摇脱壳筒','去壳分级后装袋，暮星号把生豆换回铁锚驿站，面包师按订单分装。','回家按 K，一批生豆可烘成五杯的用量。','dry',{note:'一包能烘五杯。外海停航后只剩店里的豆子和驿站余货，你也可以在自己的咖啡园采果。'});
  for(const [id,stage,how] of [
    ['beansLight','浅烘','较早结束烘焙，豆色较浅，保留更多明亮的果酸。'],
    ['beansMedium','中烘','继续发展香气，在酸甜和烘焙风味间取得平衡。'],
    ['beansDark','深烘','延长烘焙，豆色加深，烘焙气息和苦味更明显。']
  ])sell('bakery',id,'咖啡',2,['coffeeGreen'],'三穗烤炉房','烘豆师','炭火转筒','根据生豆批次设置热量与时间。'+how+' 出锅后迅速冷却再分装。','回城堡按 K，选'+stage+'配方。一份可磨一杯。','dry');
  sell('bakery','coffeeDairy','咖啡',2,['freshmilk'],'乳坊分装间','灌装工','带刻度的量壶','分装间用洁净量壶分出奶咖所需的份量，小瓶密封后立刻冷藏。','带回咖啡角，一瓶配一杯奶咖。','chill',{note:'和牧场牛奶同源，咖啡角优先用小瓶。小瓶不能替代厨房里的整份牧场牛奶。'});

  // 居家生活。家具解锁放入已有的布置目录，不挪动玩家在城堡里的摆放。
  node('fleece','原毛',['meadow','water'],'向阳牧场','剪毛人','弹簧剪','牧羊人照料羊群。合适的季节剪下羊毛，按部位、颜色和纤维品质分拣。');
  sell('works','combedwool','纺织',8,['fleece'],'飞梭织室','梳毛工','梳毛板','先洗净原毛，去除油脂和尘土，烘干后开松、梳理，使纤维排列更整齐。','两束羊毛可在城堡工作间织出毛线帽。','dry');
  node('yarn','羊毛纱线',['combedwool'],'飞梭织室','纺纱工','脚踏纺车','牵伸毛条，把纤维加捻成有强度的纱线。按粗细要求并股成线。');
  sell('works','beanie','穿戴',0,['yarn'],'飞梭工坊','针织师','木棒针','把毛线套结成有弹性的织片，收针成圆顶，整形后检查接缝。','在背包的伙伴页，给喜欢的伙伴戴上毛线帽。','fragile');
  sell('works','rug','家居',0,['yarn'],'飞梭工坊','织毯师','编织盘','先把几股纱线编成长带，再盘成圆形，逐圈缝合，最后把边缘收紧。','回城堡打开布置，在地面放下圆地毯。','fragile');
  node('stalks','干麦秆',['wheat'],'风车农场','分拣工','绑绳和钩镰','麦田收割时把麦粒和秸秆分开。挑出柔韧、完整的茎秆，干燥后成捆。');
  sell('works','straw','穿戴',0,['stalks'],'飞梭工坊','草编师','帽楦','选出粗细相近的麦秆，编成草辫，依帽楦盘绕缝合，修整帽檐。','在背包的伙伴页，给喜欢的伙伴戴上草帽。','fragile',{note:'麦秆是收麦的副产品。城堡工作间用小麦数量代替麦秆数量。'});
  root('trees','成材林木','wood','山地林场','育林员','测径尺','树木多年生长，树干逐年增粗。林场记录树种和材径，按计划采伐、更新。');
  node('logs','去枝原木',['trees'],'山下木场','伐木人','木橇','按材段截取原木，分类编号，把可用木材送往锯木作坊。');
  node('boards','干燥板材',['logs'],'港区锯木作坊','制材工','干燥窑','原木锯成毛板，控制干燥以减少后续变形。检验后刨平，按等级堆放。');
  node('wax','蜂蜡',['comb'],'果园取蜜间','养蜂人','滤蜡网','蜜蜂分泌蜡来筑巢。蜂农将取蜜时留下的蜡盖集中处理，滤去杂质，冷却成蜡块。');
  sell('works','kit_oak','建材',3,['boards','wax'],'飞梭工坊','木工','抛光布','把干燥木板裁成手作所需尺寸，顺木纹细磨。将少量蜂蜡擦入表面，再抛光。',
    '带回城堡，作为手作与布置的木质材料。','fragile',{fixed:true,cap:18});
  root('sand','石英砂','sand','河滩砂层','选砂工','铁丝筛','富含二氧化硅的石英经选矿、分级后供给玻璃坊。');
  root('lime','石灰质贝壳','sand','潮间带','巡岸人','筛筐','随潮水上岸的空贝壳与砂分开清洗、碾碎，再按工坊需要配成砂料。');
  node('ash','草木灰',['logs'],'林边炭窑','烧炭人','灰铲','点窑用的枝条烧尽，收起灰烬筛去炭粒，用作配玻璃的原料。');
  node('glassMelt','玻璃液',['sand','lime','ash'],'彩窗作坊','彩窗匠','熔制窑','筛过的砂料、碎贝壳与处理过的草木灰按量混匀，入窑熔炼，澄清后取料。');
  sell('works','kit_glass','建材',3,['glassMelt'],'飞梭工坊','玻璃工','吹管','玻璃工用吹管取料，转动、吹制并修整。作品送入退火窑，按计划降温以减小内部应力。',
    '带回城堡，制作需要透光效果的手作。','fragile',{fixed:true,cap:18,note:'彩窗作坊用河滩砂料和炭窑灰熔制。换下的旧窗片也会回到窑炉。'});
  sell('works','table','家居',0,['boards'],'飞梭工坊','家具木工','木工刨','挑选平整的桌面板，制作桌腿和横撑。开榫试装，组装后磨圆边角。','回城堡的布置目录里，放置小书桌。','fragile');
  sell('works','shelf','家居',0,['boards'],'飞梭工坊','家具木工','开槽刨','按书本高度给侧板开槽，嵌入层板，安装背板和支撑，检查稳定性。','回城堡的布置目录里，放置小书架。','fragile');
  root('clay','陶土','earth','河谷陶土层','选料工','分级筛','矿物风化后的细小颗粒沉积成黏土。陶工按可塑性挑选和配料。');
  sell('works','kit_clay','建材',2,['clay','water'],'港边陶坊','练泥师','练泥台','原土淘洗、过筛后去掉粗砂，脱去多余的水，反复练泥，让泥料均匀，减少气泡。',
    '带回城堡，作为手作与布置的陶制材料。','fragile',{fixed:true,cap:18});
  node('planter','素陶盆',['clay','water'],'港边陶坊','陶艺师','陶窑','湿泥拉坯成形，留出排水孔，干燥后入窑烧成陶盆。');
  root('green','观叶植物母株','seed','百合母本圃','园艺师','修枝剪','母株沿着茎长出带节的新梢。选取健康枝条培育同品种的小苗。');
  root('soil','栽培土','earth','园土站','配土员','园土筛','矿质土和腐熟的植物残体混合后，按根系需要调节排水和保水性。');
  sell('works','plant','家居',0,['green','planter','soil'],'百合花房','园艺师','移栽铲','把生根的枝条移入有排水孔的陶盆，补上栽培土，养护成株后送往工房。','回城堡的布置目录里，放置大盆栽。','sprout');

  root('wetland','河口水草带','shrimp','河口缓湾','水生调查员','观察镜','河边缓流和水草给小型水生动物提供藏身处。');
  sell('pier','bait_shrimp','活饵',3,['wetland'],'河虾养殖塘','养殖员','虾笼','养殖塘的河虾分批起捕，按大小筛分，合适的小虾用活水箱送往渔港。','在可钓水域的鱼饵菜单里选小河虾。','live');
  sell('pier','bait_worm','活饵',2,['soil'],'花房蚯蚓床','园艺师','蚯蚓筛','蚯蚓在富含有机质的松软湿土中活动，分拣后连少量原土放进透气盒。','从鱼饵菜单选蚯蚓，可引来多种淡水鱼。','worm');
  sell('pier','bait_dough','素饵',2,['corn','water'],'渔港饵房','制饵工','石磨','干玉米粒磨粉加水，揉成便于挂钩的小面团。','从鱼饵菜单里选面团，适合钓鲫鱼。','chill');
  sell('pier','bait_corn','素饵',3,['corn','honeyjar'],'渔港饵房','制饵工','拌料盆','取下玉米粒，拌入蜂蜜，使颗粒表面带上甜味。','从鱼饵菜单选蜜玉米粒，试试钓鲤鱼。','chill');
  sell('pier','bait_leaf','素饵',2,['cabbage'],'渔港饵房','制饵工','切叶板','取干净卷心菜叶，撕碎后用手把叶丝揉成小团。','从鱼饵菜单选菜叶团，适合钓草鱼。','chill');
  root('metalOre','含铜锡矿料','metal','外海锡岭','矿工','矿镐','外海山地开采矿石，分选后运到山脚的冶炼坊。维洛拉腹地没有这处矿脉。');
  node('metalPin','耐磨小配件',['metalOre'],'铃匠之家','制铃师','小锤','暮星号从冶炼坊换回锡青铜坯，制铃师把它和回收旧件制成轴套、环扣。');
  sell('pier','bait_lure','拟饵',6,['boards','berry','metalPin'],'渔港手作台','木作师','雕刻刀','用板材的边角料雕出流线鱼身，打磨后着色，检查入水时的摆动。','选择木头小拟饵，游戏里一个可用八次。','fragile',{note:'浆果着色、木头做身，环扣来自制铃师。旧件能回炉，损耗仍得靠外海换新料。'});

  // 柜台负责售卖，worker 指实际执行最后工序或分装的人。根资源在上游已经扣过，
  // 这里按批扣水、火，按出品率领仓里的原料（perUnit）或店中已到货的配料（take）。
  function plan(list,worker,perUnit,take={},power=0,water=0,out=1,reserve=1,typed=''){
    for(const id of list.split(' ')){
      const g=goods[id];
      if(!g||g.recipe)throw Error('工序物品未登记或重复 '+id);
      g.perUnit=perUnit;
      g.recipe={worker,take,reserve,out,typed,batch:{...(power?{power}:{}),...(water?{water}:{})}};
    }
  }
  plan(Object.values(goods).filter(g=>g.plant).map(g=>g.id).join(' '),'garden',{seed:1},{},0,0,1,0,'seed');
  plan(Object.keys(fruitField).join(' '),'market',{crop:1},{},0,1,1,0,'crop');
  plan('sunflower rose tulip lavender','garden',{flower:1},{},0,1,1,0,'flower');
  plan('dryflower','garden',{},{tulip:2});
  plan('apple pear peach','market',{orchard:1},{},0,0,1,0,'orchard');
  plan('freshmilk','market',{herd:1},{},1,1);
  plan('henegg','market',{egg:1});
  plan('honeyjar','market',{honey:1});
  Object.assign(goods.d_fruitcup.recipe,{worker:'market',out:1});
  plan('rice','market',{grain:1},{},0,0,1,0,'grain');
  plan('wheat','miller',{grain:1},{},0,0,1,0,'grain');
  plan('breadflour','miller',{flour:1});
  plan('d_milkbread','bakery',{},{breadflour:1,freshmilk:1},2,1);
  plan('biscuit','bakery',{sugar:1},{breadflour:1,freshmilk:1},2,0,2);
  plan('cake','bakery',{sugar:1},{breadflour:1,henegg:1,freshmilk:1},2,0,2);
  plan('honey','bakery',{},{honeyjar:1},1,1,2);
  plan('coffeeGreen','bakery',{beans:1});
  plan('beansLight beansMedium beansDark','bakery',{},{coffeeGreen:1},2,0,5,0);
  plan('coffeeDairy','dairy',{},{freshmilk:1},1,0,3);
  plan('combedwool','works',{fleece:1},{},1,1);
  plan('beanie','works',{},{combedwool:2});
  plan('rug','works',{},{combedwool:3});
  plan('straw','works',{straw:1});
  plan('kit_oak','works',{wood:1,wax:1},{},1,0,2);
  plan('kit_glass','glazier',{sand:1,ash:1},{},3,0,2);
  plan('kit_clay','potter',{earth:1},{},0,1,2);
  plan('table shelf','works',{wood:2},{},1);
  plan('plant','garden',{flower:1,earth:2},{},2,1);
  plan('bait_shrimp','netter',{shrimp:1},{},0,1);
  plan('bait_worm','garden',{worm:1});
  plan('bait_dough','pier',{},{corn:1},0,1,5);
  plan('bait_corn','pier',{},{corn:1,honeyjar:1},0,0,4);
  plan('bait_leaf','pier',{},{cabbage:1},0,0,4);
  plan('bait_lure','boatwright',{wood:1,pin:1},{berry:1},0,0,2);
  // 离手后仍须醒发、冷却或晾干的批次，按刻计到可发货。普通分装占一刻。
  const duration={dryflower:8,d_milkbread:3,cake:3,biscuit:2,combedwool:4,beanie:4,rug:6,
    straw:3,kit_oak:3,kit_glass:4,kit_clay:2,table:6,shelf:6,plant:6,bait_lure:2};
  for(const g of Object.values(goods))g.recipe.ticks=duration[g.id]||1;
  // 拓扑排序保证先列原料后列半成品。一个分支复用另一条链时，同一工序只展示一次。
  const trail=Object.create(null);
  function sort(id){
    const result=[],seen=new Set(),active=new Set();
    function visit(k){
      if(seen.has(k))return;
      if(!nodes[k]||active.has(k))throw Error('物资来历缺失或循环 '+k);
      active.add(k);
      nodes[k].from.forEach(visit);active.delete(k);
      seen.add(k);result.push(nodes[k]);
    }
    visit(id);return result;
  }
  for(const g of Object.values(goods)){
    const list=trail[g.id]=sort(g.id);
    g.resources=[...new Set(list.filter(n=>!n.from.length).map(n=>n.resource))];
    g.freight=services[g.transport];
    // 田边、咖啡角和饵箱只代售下列柜台商品。手作和采集仍按各自的原料结算。
    if(g.plant)g.pickup='garden';
    else if(Object.hasOwn(PP.COFFEE.prices,g.id))g.pickup='coffee';
    else if(['bait_worm','bait_dough','bait_lure'].includes(g.id))g.pickup='brook';
  }
  PP.METRO_GOODS={goods,nodes,chain:id=>trail[id]||[],services};
})();
