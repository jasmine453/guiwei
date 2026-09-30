/* 《诡味》：保留前段场景与玩法；老板来电、裂口女衔接，剧情在章节页后结算。
 * 未改动的前段文字以备份为准；本轮不将保留内容宣称为全新原创。
 */
"use strict";
const SPK = {
  "gu": {
    "name": "叶源",
    "cls": ""
  },
  "inner": {
    "name": "",
    "cls": "inner"
  },
  "woman": {
    "name": "短发女",
    "cls": ""
  },
  "yellow": {
    "name": "黄发青年",
    "cls": ""
  },
  "fat": {
    "name": "微胖女人",
    "cls": ""
  },
  "man": {
    "name": "短发男",
    "cls": ""
  },
  "sys": {
    "name": "语音条",
    "cls": "system"
  },
  "none": {
    "name": "",
    "cls": "inner"
  },
  "boss": {
    "name": "老板",
    "cls": ""
  },
  "wu": {
    "name": "吴岚",
    "cls": ""
  },
  "slit": {
    "name": "裂口女",
    "cls": "ghostv"
  }
};

const STORY_FLAGS = {
  "baseline": {
    "name": "现实基线气味",
    "type": "smell",
    "conf": "基线",
    "desc": "白花、消毒水、香灰。殡仪馆有一万种难闻的味道——这些都是正常的。记住它们，才闻得出不正常。"
  },
  "ash_cold": {
    "name": "纸灰·冷甜",
    "type": "smell",
    "conf": "低置信",
    "desc": "香灰里混着更白的纸灰，凉得不像刚烧过，底下有一丝冷甜。与熟悉的葬品气味不同，来源还不能确定。",
    "relate": [
      "baseline"
    ]
  },
  "portraits": {
    "name": "怀中的父母合照遗像",
    "type": "fact",
    "conf": "高优先级",
    "desc": "父母几天前车祸去世。你今天刚办完二老的后事，黑西装、白胸花、怀里抱着一只装有父母合照的黑色相框。这是铁一样的事实。"
  },
  "fake_call": {
    "name": "无法核实的离职通知",
    "type": "mislead",
    "conf": "记录矛盾",
    "desc": "老板的号码还在，但刚才的来电与短信都不见了。你同时想起自己没有车；那句“去负一层开车”来路不明。",
    "relate": [
      "boss_call",
      "no_car"
    ]
  },
  "cog_tamper": {
    "name": "忽然确信自己有车",
    "type": "counter",
    "conf": "记忆矛盾",
    "desc": "看过离职通知后，你对“车停在负一层”深信不疑，却想不起停车经过。",
    "relate": [
      "boss_call"
    ]
  },
  "legend": {
    "name": "裂口女传闻",
    "type": "fact",
    "conf": "未证实",
    "desc": "夜班帖子里，长发女人戴着白口罩拦住路人，问“我漂亮吗？”，随后摘下口罩，露出裂向耳侧的嘴，再问“这样呢？”。人们叫她裂口女；另有电梯镜中的笑和旧薄荷味的说法。帖子已删，传闻未经证实。"
  },
  "rot_smell": {
    "name": "薄荷下面的腐意",
    "type": "smell",
    "conf": "异常",
    "desc": "电梯下行时，腐臭里混着陈旧薄荷膏与铁锈味。单凭这股味道，仍不能认定来源。",
    "relate": [
      "legend"
    ]
  },
  "corpse_smell": {
    "name": "靠近的异味",
    "type": "smell",
    "conf": "高危",
    "desc": "新鲜血味来自短发男，另一股陈旧薄荷与铁锈气味正从电梯方向压过来。分清来源，才不会把两者混在一起。",
    "relate": [
      "rot_smell"
    ]
  },
  "paper_car": {
    "name": "纸糊的冥车",
    "type": "fact",
    "conf": "玩家可见",
    "desc": "手电光下，黄色车身有受潮的褶皱，破口里露出竹条。你看见了这些破绽，却仍有一股确信：这是自己的车。纸壳和确信同时存在。",
    "relate": [
      "no_notice"
    ]
  },
  "no_notice": {
    "name": "纸竹气味与有车的确信",
    "type": "counter",
    "conf": "感官矛盾",
    "desc": "车边能闻到纸、竹条和浆糊，车壳也有褶皱。你仍觉得它是自己的车。气味与外观支持它是纸扎物，却不能单独解释这份确信从何而来。",
    "relate": [
      "paper_car",
      "cog_tamper"
    ]
  },
  "house_key": {
    "name": "只有家门钥匙",
    "type": "fact",
    "conf": "随身物证",
    "desc": "掌心只有一片窄齿钥匙，套着出租屋的蓝色门禁扣。这是每天开家门用的钥匙，口袋里没有车钥匙。",
    "relate": [
      "cog_tamper"
    ]
  },
  "car_key_doubt": {
    "name": "疑点：钥匙对不上",
    "type": "counter",
    "conf": "主动标记·待核实",
    "desc": "你先记下家门钥匙与开车打算的矛盾。没有车钥匙不等于没有车，还需要核对来程与自己的经历。",
    "relate": [
      "house_key"
    ]
  },
  "car_scent_doubt": {
    "name": "疑点：车边只有纸竹浆糊味",
    "type": "counter",
    "conf": "主动标记·待核实",
    "desc": "你先记下车身破绽与纸竹气味的对应。它们支持纸扎物的判断，暂时不能证明这辆车为什么会被认成自己的。",
    "relate": [
      "no_notice",
      "paper_car"
    ]
  },
  "car_memory_doubt": {
    "name": "疑点：没有停车经过",
    "type": "counter",
    "conf": "主动标记·待核实",
    "desc": "你先记下那份没有过程的确信：知道车在负一层，却想不起自己如何开进来。疲惫也会影响记忆，仍要找能核对的事。",
    "relate": [
      "cog_tamper"
    ]
  },
  "taxi_arrival": {
    "name": "来程：出租车与白花",
    "type": "fact",
    "conf": "恢复的记忆",
    "desc": "司机替你开了后备厢；下车时，胸前的白花卡进车门缝，你弯腰捡了起来。这是今晚坐出租车到殡仪馆的经过。",
    "relate": [
      "house_key",
      "cog_tamper"
    ]
  },
  "man_fear": {
    "name": "短发男：恐惧占上风",
    "type": "smell",
    "conf": "中置信",
    "desc": "酸汗和急促呼吸说明他非常害怕。你暂时没有察觉攻击的征兆，但恐惧不能保证他不会伤人。"
  },
  "man_intent": {
    "name": "杀意突变",
    "type": "smell",
    "conf": "高危",
    "desc": "前门与隔板都打不开，后排挤不进第二个人。短发男听见电梯响动后，酸汗里多了尖锐的气息，手也探进衣袋。气味先给出警告，随后掏出的刀证实了攻击。",
    "relate": [
      "man_fear"
    ]
  },
  "three_inside": {
    "name": "车里的三个人",
    "type": "fact",
    "conf": "中置信",
    "desc": "车里已有短发女、黄发青年和微胖女人。前门打不开，前后排的硬隔板没有活动口。后排两人试着让位，短发男也试过挤入，剩下的空隙只容一人。"
  },
  "corpse_hand": {
    "name": "门边的倒影",
    "type": "fact",
    "conf": "异常",
    "desc": "电梯门内没有动静，金属侧板却先映出一截黑发和发白的侧脸。",
    "relate": [
      "legend"
    ]
  },
  "no_driver": {
    "name": "空着的驾驶位",
    "type": "fact",
    "conf": "现场确认",
    "desc": "左前方是副驾驶位；右前方才有方向盘和仪表盘。驾驶位空无一人，车里没有司机。",
    "relate": [
      "self_drive",
      "paper_car"
    ]
  },
  "self_drive": {
    "name": "无人驾驶",
    "type": "fact",
    "conf": "高优先级",
    "desc": "方向盘后没有人，前门与隔板仍打不开。发动机却自行响起，车辆驶出车库。家门钥匙一直留在掌心，没有插入任何锁孔。",
    "relate": [
      "paper_car",
      "no_car"
    ]
  },
  "memory_back": {
    "name": "想起自己如何来这里",
    "type": "counter",
    "conf": "已核对",
    "desc": "父母的丧事没有被忘记。你想起今晚是坐出租车来的，根本没有自己的车；刚才那份确信不属于真实经历。",
    "relate": [
      "no_car",
      "fake_call"
    ]
  },
  "no_car": {
    "name": "你真的有车吗",
    "type": "counter",
    "conf": "关键",
    "desc": "你根本没买过车。为什么会这么急匆匆来地下车库「开车」？记忆里空出来的那块，刚好塞下一辆车。"
  },
  "setup": {
    "name": "被带到同一扇车门",
    "type": "fact",
    "conf": "推测",
    "desc": "一条未经核实的催促，把你带到纸车前。短发男也认定你要抢他的位置。两次误导是否来自同一来源，还没有证据。"
  },
  "call_norecord": {
    "name": "通话记录缺失",
    "type": "counter",
    "conf": "反证",
    "desc": "通话记录里，没有那通电话。页面干净得像从没响过。"
  },
  "ghost_named": {
    "name": "「是诡！」",
    "type": "fact",
    "conf": "证词",
    "desc": "短发女把这类异常叫作“诡”，也接受裂口女这个称呼。她亲历过反光牵引，但这个名字不能解释全部现象，更不是避险办法。"
  },
  "sealed_car": {
    "name": "封死的车厢",
    "type": "fact",
    "conf": "中置信",
    "desc": "用相框木背隔开窗面后，你试着拉门把，纹丝不动；车窗也封死了。刚刚救你一命的车，成了移动的牢笼。"
  },
  "ghost_rule": {
    "name": "先找规律",
    "type": "fact",
    "conf": "同伴经验",
    "desc": "短发女把这种异常叫作“诡”。她只确认眼前的反光危险，不能凭一次目击断言所有异常遵守相同规则。"
  },
  "partner": {
    "name": "暂时合作",
    "type": "fact",
    "conf": "已约定",
    "desc": "短发女、黄发青年、微胖女人与你同乘纸车。先交换看见的线索，不把任何人的经验当成保证。"
  },
  "task_voice": {
    "name": "窦苞商场生存任务",
    "type": "phone",
    "conf": "来源不明",
    "desc": "四部手机同时收到无发件人的任务语音：请在窦苞商场里面存活二十四小时。任务的出口与规则都还没有说明，需要自行核对。"
  },
  "task_start": {
    "name": "窦苞商场 · 任务已开始",
    "type": "phone",
    "conf": "进行中",
    "desc": "四人进入窦苞商场后，先确认同行人数和入口标记。商场的出口与规则仍需现场核对。"
  },
  "boss_call": {
    "name": "老板的离职通知",
    "type": "phone",
    "conf": "待核实",
    "desc": "来电显示老板。电话或随后出现的短信催你立刻到公司取物、去负一层开车，避开了补偿问题。通知是否真实，还没核对。"
  },
  "slit_woman": {
    "name": "电梯里的裂口女",
    "type": "fact",
    "conf": "目击",
    "desc": "长发女人戴着白口罩问“我漂亮吗？”，摘下口罩后露出裂向耳侧的嘴，又问“这样呢？”。电梯侧面的反光里，她的笑先于身体靠近。",
    "relate": [
      "legend"
    ]
  },
  "mirror_rule": {
    "name": "镜中的笑先靠近",
    "type": "counter",
    "conf": "局部观察",
    "desc": "持续盯住金属反光中的笑脸时，身体不由自主向它前移。移开视线或挡住眼前的映像后，牵引暂时停止，气味却仍在。尚未测出安全凝视时长，也不能据此认定普通玻璃全都危险或全都安全。",
    "relate": [
      "slit_woman"
    ]
  },
  "man_fall": {
    "name": "短发男失去回应",
    "type": "fact",
    "conf": "生死未明",
    "desc": "他在柱边抬眼盯向电梯侧板。车动后，你从遮过的后窗下沿看见他的脚转向电梯，随后身体倒下。没有回应，伤势与反光各起了什么作用尚不清楚，生死也未确认。",
    "relate": [
      "mirror_rule"
    ]
  },

};

const STORY = [
  {
    "id": "S01",
    "chapter": "壹 · 殡仪馆",
    "art": "funeral",
    "ambient": "funeral",
    "goal": "凌晨的殡仪馆。离开前，先看清周围三处动静。",
    "hotspots": [
      {
        "id": "myportraits",
        "label": "怀中的遗像",
        "rect": [
          5,
          46,
          36,
          39
        ],
        "clicks": [
          "一张父母的黑白遗照。拍这张合照时，妈妈伸手替爸爸理过衣领。相框还带着照相馆的味道，你却再也看不到她做那个动作了。",
          "玻璃贴着你的左臂，冷得硌人。",
          "你父母几天前死于车祸。<br>今天，你刚料理完二老的后事。"
        ],
        "flag": "portraits",
        "flagAt": 0
      },
      {
        "id": "censer",
        "label": "香炉",
        "rect": [
          64,
          57,
          15,
          25
        ],
        "clicks": [
          "香灰堆得很满，边缘混着烧剩的纸屑。",
          "指腹轻轻一碰，灰便塌了下去。",
          "没什么异常。"
        ]
      },
      {
        "id": "phone",
        "label": "手机",
        "rect": [
          0,
          74,
          9,
          16
        ],
        "clicks": [
          "临近凌晨，信号满格，没有未接来电。",
          "父亲的号码还留在通讯录里。",
          "你还没来得及删，也不想删。"
        ]
      },
      {
        "id": "ash",
        "label": "地面纸灰",
        "rect": [
          45,
          65,
          27,
          25
        ],
        "clicks": [
          "鞋边沾着一些纸灰。",
          "大概是从灵堂一路带出来的。",
          "你抬脚蹭了蹭，没有在意。"
        ]
      }
    ],
    "smells": [
      {
        "x": 86,
        "y": 55,
        "r": 5,
        "color": "coldwhite",
        "label": "白花·消毒水",
        "text": "丧事的味道。难闻，但正常。这是现实的基线。",
        "flag": "baseline"
      },
      {
        "x": 45,
        "y": 84,
        "r": 6,
        "color": "green",
        "label": "纸灰·冷甜",
        "text": "烧过的纸。可底下有一丝冷甜，和你熟悉的葬品气味都不同。",
        "deepText": "冷甜底下，还有一层被压住的腐意。<br>如同往生悲戚与阴晦念想缠作一路。",
        "flag": "ash_cold"
      },
      {
        "x": 15,
        "y": 60,
        "r": 6,
        "color": "coldwhite",
        "label": "你自己",
        "text": "你的黑西装上全是香火味，疲惫压在最底层。<br>你三天没怎么睡了。"
      }
    ],
    "beats": [
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "凌晨一点四十七分。殡仪馆最后一盏长廊灯还亮着。"
          ],
          [
            "none",
            "告别厅的门在身后合上。工作人员已经离开，只剩花圈、消毒水和未散尽的香灰味。"
          ],
          [
            "inner",
            "你的黑西装袖口沾着纸灰，胸前的白花也被压皱了。你三天没怎么合眼，脚下像踩着一层雾。"
          ],
          [
            "none",
            "几天前，一场车祸带走了你的父母。\n今晚，是你送他们最后一程。"
          ],
          [
            "inner",
            "父母的后事刚办完。怀里的遗像，比你想象中更沉。"
          ],
          [
            "gu",
            "爸，妈。……我们回家。"
          ]
        ]
      },
      {
        "type": "hint",
        "text": "你鼻子天生灵敏。先看清周围，再辨认这里的气味。"
      },
      {
        "type": "explore",
        "need": 3,
        "countSmell": true
      },
      {
        "type": "smell",
        "need": 1,
        "targets": [
          1
        ],
        "hint": "白色气味点击即可，其他颜色按住 3 秒。"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "inner",
            "白花、消毒水、香灰你都认得。但纸灰底下那丝冷甜，你找不到熟悉的来处。"
          ],
          [
            "inner",
            "走吧。别让你的爸妈在这种地方多待。"
          ]
        ]
      }
    ]
  },
  {
    "id": "S02",
    "chapter": "贰 · 来电",
    "art": "funeral",
    "ambient": "funeral",
    "goal": "离职通知来得突然。先看看<b>怀中的遗像</b>，再去电梯。",
    "hotspots": [
      {
        "id": "portrait2",
        "label": "怀中的遗像",
        "rect": [
          5,
          46,
          36,
          39
        ],
        "danger": true,
        "clicks": [
          "你把手机压到相框边，试着回想自己的车。负一层，答案来得很快；停车时的画面却一点也没有。",
          "玻璃里照出自己通红的眼睛。父母的后事才刚办完，老板却连一句都没问。",
          "你把相框抱紧。先拿走自己的东西，天亮后再谈补偿。"
        ],
        "flag": "cog_tamper",
        "flagAt": 0
      },
      {
        "id": "chestflower",
        "label": "白色胸花",
        "rect": [
          16,
          46,
          6,
          8
        ],
        "clicks": [
          "领口的白色胸花随着脚步摇晃。",
          "只有刚办完丧事的人，才会戴着它。"
        ]
      },
      {
        "id": "corridor2",
        "label": "长廊尽头",
        "rect": [
          40,
          25,
          20,
          30
        ],
        "danger": true,
        "clicks": [
          "长廊尽头就是电梯。",
          "顶灯闪了两下，手机屏幕也跟着暗了。",
          "你只想着赶到公司，没问自己为什么要在凌晨两点办理离职。"
        ],
        "advance": true
      }
    ],
    "smells": [],
    "beats": [
      {
        "type": "call",
        "caller": "老板",
        "num": "已存联系人",
        "lines": [
          [
            "boss",
            "喂，叶源？还在睡？赶紧来公司！"
          ],
          [
            "gu",
            "我在殡仪馆。请假的事，我给你发过消息。"
          ],
          [
            "boss",
            "你先别说这个。公司决定开除你了，你现在来离职。"
          ],
          [
            "gu",
            "现在？项目昨天还让我改，我昨天刚push的github。"
          ],
          [
            "boss",
            "现在有豆seek，你那点活它都能干。你现在来把东西拿走。"
          ],
          [
            "gu",
            "辞退可以。补偿呢？N+1怎么算？"
          ],
          [
            "boss",
            "别跟我扯。你桌上的东西今晚就清，来晚了我让保洁全扔。"
          ],
          [
            "none",
            "电话里短暂地安静了一下。老板接着说出一句很轻的话。"
          ],
          [
            "boss",
            "你的车在负一层。开过来，很快。"
          ],
          [
            "none",
            "通话断了。你对着黑屏等了两秒，才把手机放下。"
          ],
          [
            "inner",
            "电脑里还有自己的资料。先拿回来，别的留证据再说。"
          ]
        ],
        "declineRounds": [
          [
            [
              "none",
              "你挂掉来电。屏幕刚暗下去，第二通电话立刻又打了进来。"
            ],
            [
              "inner",
              "同一个号码，像是知道你刚才按了什么。"
            ]
          ],
          [
            [
              "none",
              "你再次按下拒接。铃声没有远去，反而贴着耳边重新响起。"
            ]
          ]
        ],
        "declineDeath": {
          "title": "死亡",
          "echoKey": "die_call_declined",
          "cause": "第三次拒接老板来电后，手机里的铃声没有停止。你循着那句“负一层”走下去，电梯门在身后合上，黑暗从听筒里漫了出来。",
          "lastAct": "连续三次按下拒接，仍朝负一层走去",
          "lastSmell": "冷甜纸灰混着潮湿铁锈，从手机听筒里一阵阵涌出。",
          "hint": "老板来电必须接听。前两次拒接会留下警告，第三次拒接会把你送进没有出口的来电里。",
          "note": "屏幕上没有未接来电记录，只有那句“负一层”留在脑子里。",
          "backTo": "S02"
        }
      },
      {
        "type": "flag",
        "id": "boss_call"
      },
      {
        "type": "hint",
        "text": "记住刚才那句“车在负一层”。你能想起停车的经过吗？"
      },
      {
        "type": "explore",
        "need": 1,
        "require": [
          "portrait2"
        ]
      },
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "你把手机揣回裤兜，抱着相框朝电梯走去。"
          ],
          [
            "none",
            "白色胸花蹭着领口。你腾出一只手，已经摸到了口袋里的钥匙。"
          ],
          [
            "inner",
            "负一层。车在那里。你确信如此。"
          ]
        ]
      }
    ]
  },
  {
    "id": "S03",
    "chapter": "叁 · 负一层",
    "art": "elevator",
    "ambient": "elevator",
    "goal": "电梯没有启动。<br>先<b>调查一处</b>，<br>然后点击 <b>B1</b> 确认故障。",
    "hotspots": [
      {
        "id": "b1",
        "label": "B1 按钮",
        "controlText": "B1",
        "rect": [
          82,
          58,
          7,
          10
        ],
        "danger": true,
        "clicks": [
          "你按下负一层。金属面板凉得像尸皮。",
          "B1短促地亮了一下，随即熄灭。电梯没有启动。",
          "狭窄安静的轿厢里，只剩继电器空响了一声。"
        ],
        "advance": true
      },
      {
        "id": "openbtn",
        "label": "开门键",
        "controlText": "开门",
        "rect": [
          82,
          46,
          7,
          9
        ],
        "clicks": [
          "手指从开门键前掠过。",
          "老板只留了一句“来晚了全扔”。你不想再听见那种口气。"
        ]
      },
      {
        "id": "floorNum",
        "label": "楼层显示",
        "controlText": "1",
        "rect": [
          43,
          4.5,
          14,
          9
        ],
        "clicks": [
          "黑色屏幕上亮着红色的“1”，一直没有变化。",
          "轿厢没有移动。楼层数字仍停在一层。",
          "继电器偶尔空响一声，脚底没有下行的震动。"
        ]
      },
      {
        "id": "mirror",
        "label": "电梯镜面",
        "rect": [
          3,
          25,
          12,
          55
        ],
        "clicks": [
          "镜子里映着一个年轻男人。",
          "他抱着遗像，脸色惨白。",
          "你只看了一眼，便移开视线。"
        ]
      }
    ],
    "smells": [
      {
        "x": 50,
        "y": 55,
        "r": 9,
        "color": "green",
        "label": "下沉的空气",
        "text": "电梯每降一格，那股怪味就厚一层。像在往一口井底下潜。",
        "deepText": "气流里有腐意、陈旧薄荷膏和铁锈的味道。越往下，越清楚；暂时还找不到源头。",
        "flag": "rot_smell"
      }
    ],
    "beats": [
      {
        "type": "dialog",
        "lines": [
          [
            "inner",
            "先把东西拿回来。再快一点。"
          ]
        ]
      },
      {
        "type": "explore",
        "need": 1,
        "advanceAfterNeed": true,
        "advanceId": "b1"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "你按下 B1。顶灯猛地闪了两下，楼层数字彻底熄灭。"
          ],
          [
            "inner",
            "你心里莫名一悚。"
          ],
          [
            "none",
            "右侧一块老旧的检修盖板被震开一条缝，里面的备用回路已经断开。"
          ]
        ]
      },
      {
        "type": "veil",
        "black": true,
        "skipIfEventOnce": "elevator_power",
        "lines": [
          "顶灯熄灭，",
          "轿厢彻底陷入黑暗。",
          "备用回路已经断开。",
          "接入四路电力，",
          "电梯才能重新启动。"
        ]
      },
      {
        "type": "powerWire",
        "miniGame": "elevator_power"
      },
      {
        "type": "fx",
        "do": "elevDown"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "总闸被推上。冷白顶灯一盏接一盏重新亮起。"
          ],
          [
            "none",
            "B1再次亮成暗红色，轿厢猛地一震，终于开始下行。"
          ]
        ]
      },
      {
        "type": "smell",
        "need": 1,
        "targets": [
          0
        ],
        "hint": "白色气味点击即可，其他颜色按住 3 秒。"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "inner",
            "一股奇怪的味道飘入鼻腔，让你毛骨悚然。"
          ],
          [
            "inner",
            "你常能从气息里察觉紧张或敌意，可味道混在一起时，也会分错来源。"
          ],
          [
            "inner",
            "腐臭底下有一丝陈旧薄荷味，还夹着铁锈。这种搭配，你从没闻过。"
          ],
          [
            "none",
            "一则流传在大豆市的恐怖传闻，忽然浮上你的脑海。"
          ]
        ]
      },
      {
        "type": "veil",
        "lines": [
          "你记起一条被删掉的夜班帖子。",
          "帖子说，大豆市的夜班车库里，有个长发女人总戴着一只白口罩。",
          "她会在电梯门合上前拦住独行的人，先问：“我漂亮吗？”",
          "回答以后，她会慢慢摘下口罩，嘴角从唇边一直裂到耳侧。",
          "她会再问：“这样呢？”",
          "有人说，电梯镜子里先出现的不是她的人，而是一张朝你笑的脸。",
          "等那张笑脸靠近，旧薄荷膏和铁锈味会先钻进喉咙。",
          "帖子被删了，发帖的人也没再上线；后来没人说清，他到底有没有走出那部电梯。"
        ]
      },
      {
        "type": "flag",
        "id": "legend"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "没等你继续想，电梯门已经缓缓打开。"
          ],
          [
            "none",
            "轿厢里的光漏出去，只能勉强照亮前方一小片区域。"
          ],
          [
            "inner",
            "先找你自己的车。"
          ]
        ]
      }
    ]
  },
  {
    "id": "S04",
    "chapter": "肆 · 找车",
    "art": "garagePaper",
    "ambient": "garage",
    "goal": "找到自己的车。<b>调查三处</b>——破绽看得见，你却视而不见。",
    "hotspots": [
      {
        "id": "papercar",
        "label": "你的「车」",
        "rect": [
          52,
          52,
          26,
          24
        ],
        "danger": true,
        "clicks": [
          "找到了。你的车停在记忆中的位置——可模糊灯光下，那分明是一辆纸糊的冥车：皱巴白纸裹着竹条，勉强撑出汽车的形状。",
          "车身没有金属反光，只有受潮纸面的灰白褶皱。",
          "可在你的认知里，它就是你的车。没有任何值得怀疑的地方。"
        ],
        "flag": "paper_car",
        "flagAt": 0,
        "advance": true
      },
      {
        "id": "water",
        "label": "地面积水",
        "rect": [
          28,
          82,
          22,
          11
        ],
        "clicks": [
          "手电从积水表面扫过。",
          "水里映出的车身皱皱巴巴，像一团泡湿的纸。",
          "你却只觉得地下车库的光线太差。"
        ]
      },
      {
        "id": "vent",
        "label": "黑暗深处",
        "rect": [
          85,
          22,
          11,
          11
        ],
        "danger": true,
        "clicks": [
          "黑暗深处没有脚步，也没有人声。",
          "只有那股腐臭，正在不断变浓。",
          "你不由加快了脚步。"
        ]
      }
    ],
    "smells": [
      {
        "x": 63,
        "y": 62,
        "r": 10,
        "color": "green",
        "label": "臭味·渐浓",
        "text": "那股臭味越来越浓烈了。它不在某个方向——它在朝这里来。",
        "deepText": "臭味有脚步。不是走，是拖。湿布擦过地面的那种拖。"
      },
      {
        "x": 40,
        "y": 78,
        "r": 7,
        "color": "green",
        "label": "纸·冥味",
        "text": "大量的纸。旧的、压平的、烧给死人的那种纸。就从那辆「车」上飘过来。",
        "deepText": "纸味里夹着竹条和浆糊——不是工业材料，是扎纸铺的手艺。这辆车，是给人走的最后一程准备的。",
        "flag": "no_notice"
      }
    ],
    "beats": [
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "四周一片漆黑，只有远处指示牌泛着惨绿的光。"
          ],
          [
            "none",
            "你循着记忆走出电梯，脚步越来越快。"
          ],
          [
            "inner",
            "因为那股腐臭，正在不断变浓。"
          ]
        ]
      },
      {
        "type": "explore",
        "need": 3,
        "countSmell": true
      },
      {
        "type": "smell",
        "need": 1,
        "targets": [
          1
        ],
        "hint": "闻一闻眼前这辆「车」：白色气味点击即可，其他颜色按住 3 秒。"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "inner",
            "纸、竹条，还有浆糊……"
          ],
          [
            "inner",
            "大概是这几天殡仪馆的味道。——这些味道明明近在眼前，你却没有产生任何怀疑。"
          ],
          [
            "none",
            "昏暗车库里，那辆黄色轿车正停在原处。"
          ],
          [
            "none",
            "你只认定了一件事——这是你的车。"
          ],
          [
            "none",
            "你丝毫未觉车的古怪，握住钥匙，刚要拉开车门——"
          ]
        ],
        "visuals": [
          "assets/images/used/scenes/004.webp",
          "assets/images/used/scenes/004.webp",
          "assets/images/used/scenes/004.webp",
          "assets/images/used/scenes/004.webp",
          "assets/images/used/scenes/006.webp"
        ]
      }
    ],
    "contentRevision": 2
  },
  {
    "id": "S05",
    "chapter": "伍 · 争车",
    "art": "conflict",
    "ambient": "tense",
    "goal": "车前突然多了个人。<b>调查短发男与后车门</b>，再决定怎么办。",
    "hotspots": [
      {
        "id": "man",
        "label": "短发男",
        "rect": [
          46,
          45,
          16,
          45
        ],
        "clicks": [
          "他身形与你相仿，满头大汗，眼里全是惊恐。语气虽然凶狠，气味里却只有恐惧，暂时没有恶意。",
          "他眼里全是惊恐，像刚从什么东西手里逃出来。",
          "他的语气很凶，气味里却只有恐惧，暂时没有太多的恶意。"
        ],
        "flag": "man_fear",
        "flagAt": 0
      },
      {
        "id": "reardoor",
        "label": "后车门",
        "rect": [
          56,
          44,
          10,
          30
        ],
        "danger": true,
        "clicks": [
          "推搡之间，短发男带开后车门——车里已经坐着三个陌生人，一男两女。",
          "车里已经坐着三个人，一男两女。"
        ],
        "flag": "three_inside",
        "flagAt": 0,
        "advance": true
      }
    ],
    "smells": [
      {
        "x": 54,
        "y": 60,
        "r": 9,
        "color": "coldwhite",
        "label": "恐惧·酸汗",
        "text": "他身上全是恐惧的酸味。人装不出这种味道。",
        "deepText": "恐惧底下没有恶意——至少此刻没有。他怕的不是你，是身后正在靠近的东西。"
      },
      {
        "x": 63,
        "y": 62,
        "r": 8,
        "color": "green",
        "label": "臭味·又近了",
        "text": "尸臭还在靠近。留给所有人的时间，都不多了。",
        "deepText": "尸臭贴着地面爬。前面是纸味，后面是尸臭——两股味道在车门这里撞在一起。"
      }
    ],
    "beats": [
      {
        "type": "fx",
        "do": "stinger"
      },
      {
        "type": "dialog",
        "visuals": [
          "assets/images/used/scenes/007.webp?v=6",
          "assets/images/used/scenes/007.webp?v=6",
          "assets/images/used/scenes/007.webp?v=6",
          "assets/images/used/scenes/008.webp",
          "assets/images/used/scenes/008.webp",
          "assets/images/used/scenes/008.webp",
          "assets/images/used/scenes/008.webp",
          "assets/images/used/scenes/008.webp",
          "assets/images/used/scenes/008.webp",
          "assets/images/used/scenes/008.webp"
        ],
        "lines": [
          [
            "none",
            "一个模糊的人影突然出现在车前。"
          ],
          [
            "inner",
            "你惊出一身冷汗——刚才竟完全没有嗅到他的存在。"
          ],
          [
            "inner",
            "是那股突然浓烈起来的腐臭……遮住了他的气味？"
          ],
          [
            "none",
            "眼看对方要钻进后座，你连忙阻止。"
          ],
          [
            "gu",
            "你干什么！这是我的车，你上我的车干什么？"
          ],
          [
            "man",
            "滚开！你给老子看清楚了，这TM是一辆纸车！"
          ],
          [
            "inner",
            "纸车？"
          ],
          [
            "inner",
            "你又看了一眼。没错，这就是你的车。哪里来的纸车……"
          ],
          [
            "gu",
            "你疯了？上别人的车，还胡言乱语。"
          ],
          [
            "inner",
            "老板正催着清你的工位。你没时间陪他纠缠。"
          ]
        ]
      },
      {
        "type": "explore",
        "require": [
          "man",
          "reardoor"
        ]
      },
      {
        "type": "cg",
        "steps": [
          {
            "image": "assets/images/used/scenes/009.webp?v=6",
            "minMs": 1200,
            "zoom": true,
            "hotspot": {
              "rect": [
                10,
                19,
                52,
                48
              ],
              "label": "查看车内的三个人"
            }
          }
        ]
      },
      {
        "type": "dialog",
        "lines": [
          [
            "gu",
            "什么情况？你们……是谁？为什么会在我车里？"
          ],
          [
            "woman",
            "还等什么，快点上车。"
          ],
          [
            "woman",
            "你们两谁上都行。"
          ],
          [
            "inner",
            "话音落下，短发男身上的味道骤然变了。"
          ],
          [
            "inner",
            "恐惧之中，突然滋生出杀意。"
          ]
        ]
      },
      {
        "type": "flag",
        "id": "man_intent"
      },
      {
        "type": "sfx",
        "name": "stinger2"
      },
      {
        "type": "dialog",
        "visuals": [
          "assets/images/used/scenes/010.webp",
          "assets/images/used/scenes/010.webp",
          "assets/images/used/scenes/011.webp?v=2"
        ],
        "lines": [
          [
            "none",
            "短发男手里多出一把小刀朝你刺过来！"
          ],
          [
            "none",
            "他没有出声。可在他动手以前，那股杀意已经钻进了你的鼻腔。"
          ],
          [
            "inner",
            "你猛然后撤，小刀擦着你的鼻尖而过。"
          ]
        ]
      },
      {
        "type": "qte",
        "mode": "chase",
        "miniGame": "garage_chase",
        "prompt": "短发男追了上来——别被他抓住，沿相连的道路逃到安全出口！",
        "core": "车库追逃",
        "failTo": "chase_caught",
        "okText": "你绕过车尾，借承重柱挡住他的视线，抢先一步抵达安全出口。"
      },
      {
        "type": "cg",
        "steps": [
          {
            "image": "assets/images/used/scenes/011.webp?v=2",
            "caption": "刀锋落下，你举起父母的遗像相框硬生生挡住。",
            "minMs": 1000,
            "zoom": true
          },
          {
            "image": "assets/images/used/scenes/013.webp?v=2",
            "caption": "他踉跄撞上墙，你贴身反扣住他的持刀手，刀尖被带离咽喉。",
            "minMs": 1050,
            "zoom": true
          }
        ]
      },
      {
        "type": "sfx",
        "name": "stinger2"
      },
      {
        "type": "qte",
        "mode": "shake",
        "actionKind": "knife",
        "prompt": "",
        "core": "反击",
        "duration": 15,
        "music": "assets/audio/music/counterattack-shake-music.mp3"
      },
      {
        "type": "cg",
        "steps": [
          {
            "image": "assets/images/used/scenes/014.webp?v=5",
            "caption": "你夺过小刀，反手握住刀柄向前刺入短发男的颈侧。",
            "minMs": 1200,
            "zoom": true
          },
          {
            "image": "assets/images/used/scenes/015.webp?v=1",
            "caption": "血腥气刚涌出来，电梯深处又飘来一层陈旧的薄荷与铁锈味。",
            "minMs": 1200,
            "zoom": true
          }
        ]
      },
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "短发男撞在承重柱上，仍攥着小刀朝你扑来。"
          ],
          [
            "inner",
            "你举起遗像相框挡开刀锋，顺势砸中他的鼻梁。一声脆响，鼻骨当场断裂。"
          ],
          [
            "inner",
            "他仍朝你扑来。你反扣住他的持刀手腕，夺过小刀，反手握住刀柄向前刺入他的颈侧。"
          ],
          [
            "inner",
            "温热的血腥气刚涌出来，你的喉头便猛地一哽。那股经久不散的腐臭已经浓到发涩，像一个浑身腐烂的东西，也正无声无息地朝你们靠近。"
          ],
          [
            "inner",
            "那是，尸体的臭味。"
          ]
        ]
      },
      {
        "type": "flag",
        "id": "corpse_smell"
      }
    ],
    "branches": {
      "chase_caught": [
        {
          "type": "death",
          "title": "死亡",
          "echoKey": "die_chase_caught",
          "cause": "在车库追逐中被短发男抓住",
          "lastAct": "逃向纸车 · 与追击路线重合",
          "lastSmell": "刀锋铁锈、血、恐惧酸汗",
          "hint": "短发男总会先走一步。别踏进他所在的节点，也别把自己送进他的最短路线。",
          "note": "他抓住你的瞬间，小刀已经刺入要害。",
          "rewindToMiniGame": "garage_chase",
          "backTo": "S05"
        }
      ]
    },
    "contentRevision": 2
  },
  {
    "id": "S08",
    "contentRevision": 2,
    "chapter": "陆 · 裂口女",
    "art": "slitWoman",
    "ambient": "horror",
    "goal": "电梯又开了。<b>调查两处</b>，辨认靠近的气味。注意反光里的变化。",
    "hotspots": [
      {
        "id": "elevdoor",
        "label": "电梯门",
        "rect": [
          10,
          20,
          22,
          31
        ],
        "danger": true,
        "clicks": [
          "轿厢门敞开，金属侧板映出一个戴白口罩的长发女人。她本人还在门后，映像却已到了门槛。",
          "门后能看见一截衣摆，仍停在原处；侧板里的白口罩却又大了一圈。",
          "地面上没有相应的脚步声。"
        ]
      },
      {
        "id": "hand",
        "label": "门边倒影",
        "rect": [
          12,
          31,
          18,
          16
        ],
        "danger": true,
        "clicks": [
          "电梯门内黑得看不清人，侧板上却先映出黑发、白口罩，以及一双直盯着你的眼睛。",
          "侧板里的脸又近了一点，门内仍没有脚步声。",
          "你避开反光，只看门槛下的地面。"
        ],
        "flag": "corpse_hand",
        "flagAt": 0
      },
      {
        "id": "man8",
        "label": "短发男",
        "rect": [
          7,
          49,
          55,
          39
        ],
        "clicks": [
          "他一手撑地，另一只手死死压住颈侧伤口，蜷缩在柱边。胸口还在起伏。",
          "血正从指缝间渗出。他抬眼盯向电梯侧板，你叫他低头，他没有回应。"
        ]
      },
      {
        "id": "cardoor8",
        "label": "车门",
        "rect": [
          58,
          34,
          22,
          24
        ],
        "danger": true,
        "clicks": [
          "后车门还开着，门框挡住电梯侧板的大半反光。",
          "车内三人都压着头，短发女用衣袖挡住了侧窗。",
          "短发女伸出一只手，示意你靠近。她自己也不敢把脸转向侧板。"
        ]
      }
    ],
    "smells": [
      {
        "x": 35,
        "y": 75,
        "r": 12,
        "color": "green",
        "label": "薄荷·铁锈",
        "text": "腐臭里浮出一股陈旧的薄荷膏味，凉得牙根发酸。",
        "deepText": "味道从电梯方向来。侧板里戴口罩的脸越靠越近，气味却没有同样变浓；映像的位置，未必是她身体的位置。",
        "flag": "corpse_smell"
      }
    ],
    "beats": [
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "「叮。」电梯门再次打开。"
          ],
          [
            "none",
            "门内没有脚步声。薄荷气味一阵阵从黑暗里漫出来。"
          ],
          [
            "none",
            "旁边的金属侧板先映出一个长发女人。白口罩遮住她的嘴，一双眼睛直直看着你。"
          ],
          [
            "slit",
            "我漂亮吗？"
          ]
        ]
      },
      {
        "type": "explore",
        "need": 2
      },
      {
        "type": "smell",
        "need": 1,
        "targets": [
          0
        ]
      },
      {
        "type": "cg",
        "seq": "s08-slit-woman-reveal",
        "rapid": false,
        "skippable": false,
        "steps": [
          {
            "image": "assets/images/used/scenes/015.webp?v=1",
            "alt": "地下车库里电梯门敞开着，门内漆黑，叶源护着遗像站在车旁",
            "caption": "门内没有脚步声。薄荷气味一阵阵漫出来。",
            "minMs": 3600,
            "fadeInMs": 0
          },
          {
            "image": "assets/images/used/scenes/016.webp?v=2",
            "alt": "白口罩遮住嘴的长发女人站在电梯门内，一双眼睛直直看着你",
            "caption": "白口罩遮住她的嘴，一双眼睛直直看着你。\n“我漂亮吗？”",
            "minMs": 3600,
            "fadeInMs": 0
          },
          {
            "black": true,
            "minMs": 950,
            "blackHoldMs": 180
          },
          {
            "image": "assets/images/used/scenes/017.webp?v=3",
            "caption": "她摘下口罩，嘴角一直裂到耳侧。\n“这样呢？”",
            "minMs": 4800,
            "fadeInMs": 0,
            "sfx": "ghostLaugh",
            "haptic": 18
          }
        ]
      },
      {
        "type": "flag",
        "id": "slit_woman"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "你多看了一眼。侧板里的那张脸骤然拉近，镜中只剩她睁大的眼睛。"
          ],
          [
            "none",
            "薄荷味仍从电梯方向漫来，没有随那张脸突然变近。气味能提醒你不对劲，却量不出她离你多远。"
          ],
          [
            "none",
            "你的肩膀不由自主向前倾，相框木边拖着手臂，一只鞋已经蹭过地面。你根本没想往前走。"
          ],
          [
            "woman",
            "我刚才也被带着往前挪过……你脚下！"
          ],
          [
            "inner",
            "她还在问“这样呢”，催你把眼睛抬高。门框在身侧，相框的木背也能挡住眼前那张脸。"
          ]
        ]
      },
      {
        "type": "checkpoint",
        "id": "S08"
      },
      {
        "type": "choice",
        "miniGame": "mirror_choice",
        "title": "镜中的笑脸还在等你抬头",
        "time": 12,
        "options": [
          {
            "text": "低头，沿门框退进后座",
            "to": "board"
          },
          {
            "text": "转过相框，用木背挡住映像",
            "to": "cover_mirror"
          },
          {
            "text": "盯住映像，确认她到底在哪",
            "risky": true,
            "to": "die_mirror"
          },
          {
            "text": "迟疑时，被同伴遮眼拉回车内",
            "to": "pulled_aboard",
            "timeout": true
          }
        ]
      },
      {
        "type": "flag",
        "id": "mirror_rule"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "woman",
            "我刚才缩回门框后，那股劲也停了。可我不知道她还能从哪里过来。"
          ],
          [
            "none",
            "短发男还撑在柱边，抬着脸盯向侧板。你喊了一声“低头”，他没有回应。"
          ],
          [
            "none",
            "你把玻璃朝向胸口，木背挡在侧窗边。薄荷味仍在，谁也没有再抬头试一次。"
          ]
        ]
      }
    ],
    "branches": {
      "board": [
        {
          "type": "dialog",
          "lines": [
            [
              "none",
              "你把视线压到鞋尖。肩膀上的牵引立刻松开，向前蹭的鞋停住了；薄荷味并没有消失。"
            ],
            [
              "none",
              "你转过相框，让木背朝外，沿门框退进后座。短发女抓住衣领，帮你避开侧窗。"
            ]
          ]
        },
        {
          "type": "continue"
        }
      ],
      "cover_mirror": [
        {
          "type": "dialog",
          "lines": [
            [
              "none",
              "你把玻璃转向胸前，抬起不反光的木背，遮住视野中的笑脸。肩膀不再前倾，停在原地的鞋尖终于能向后挪。"
            ],
            [
              "none",
              "你没有把相框放下，只从它下面看脚边的门槛，侧身退进后座。短发女扶住你的手肘。"
            ]
          ]
        },
        {
          "type": "continue"
        }
      ],
      "pulled_aboard": [
        {
          "type": "dialog",
          "lines": [
            [
              "none",
              "你迟疑着又向前滑了半步。短发女探出身，把衣袖横到你眼前，另一只手抓住你的后领。"
            ],
            [
              "none",
              "笑脸被挡住的瞬间，向前的牵引停了。她用力把你拽进后座，你膝盖撞上门槛，才重新站稳。"
            ]
          ]
        },
        {
          "type": "continue"
        }
      ],
      "die_mirror": [
        {
          "type": "dialog",
          "lines": [
            [
              "none",
              "你抬眼寻找那张脸。映像的嘴角立刻贴到了金属边缘。"
            ],
            [
              "none",
              "你还想从她眼里找出本体的位置，身体已被拖离车门。短发女伸手落空，电梯门框迎面撞来。"
            ]
          ]
        },
        {
          "type": "death",
          "title": "死亡",
          "echoKey": "die_mirror",
          "cause": "持续注视反光中的笑脸",
          "lastAct": "追看裂口女的映像",
          "lastSmell": "电梯口的陈旧薄荷与铁锈",
          "hint": "映像靠近时，你也开始被拖着前移。先移开视线或用不反光的木背遮住笑脸，再退向车门。",
          "note": "气味留在电梯口，映像却能沿着你的视线靠近。",
          "rewindToMiniGame": "mirror_choice",
          "backTo": "S08"
        }
      ]
    }
  },
  {
    "id": "S09",
    "contentRevision": 2,
    "chapter": "柒 · 发动",
    "art": "carParked",
    "ambient": "carIdle",
    "goal": "先确认前排的情况；需要查看车后时，遮住反光，只留窗沿的窄缝。",
    "hotspots": [
      {
        "id": "driver9",
        "label": "右前方 · 方向盘",
        "rect": [
          56,
          27,
          26,
          43
        ],
        "danger": true,
        "clicks": [
          "右前方才是驾驶位。方向盘和仪表盘都在那里，座椅却空着。",
          "方向盘后没有司机，脚踏附近也没有任何人。",
          "驾驶位空无一人。可这辆车像在等待发车。"
        ],
        "flag": "no_driver",
        "flagAt": 0
      },
      {
        "id": "passenger9",
        "label": "左前方 · 黄发青年",
        "rect": [
          14,
          30,
          23,
          41
        ],
        "clicks": [
          "黄发青年坐在左前方的副驾驶位；他面前没有方向盘。",
          "左前方只是副驾驶位。黄发青年缩在座椅里，不时回头看向车后。"
        ]
      },
      {
        "id": "rearwin",
        "label": "车后窗",
        "rect": [
          12,
          16,
          25,
          30
        ],
        "danger": true,
        "clicks": [
          "你先与短发女用衣袖遮住后窗上半部，木相框护在脸侧，只从下沿窄缝看地面。短发男的鞋和撑地的手还在柱旁。",
          "窄缝边缘浮出一道不属于地面的白影。你立刻垂眼，短发女把遮挡再压低。",
          "你没有沿着白影寻找脸。遮过的窗沿只留出一小段地面。"
        ],
        "advance": true
      },
      {
        "id": "woman9",
        "label": "短发女",
        "rect": [
          31,
          52,
          12,
          38
        ],
        "clicks": [
          "她脸色也很白，一只手始终压着侧窗。",
          "她看见你抬头，立刻指了指自己的眼睛，又把手向下压。"
        ]
      },
      {
        "id": "seat9",
        "label": "身下的座位",
        "rect": [
          82,
          74,
          16,
          24
        ],
        "clicks": [
          "座椅是普通的旧布面。弹簧一直咯咯作响。",
          "可外面的车身，分明是白纸和竹条。"
        ]
      }
    ],
    "smells": [
      {
        "x": 50,
        "y": 45,
        "r": 10,
        "color": "coldwhite",
        "label": "车厢·恐惧",
        "text": "恐惧灌进鼻腔。这一车人，都在怕。紧张，反而是最轻的味道。",
        "deepText": "恐惧有层次：黄发青年的急促、微胖女人的沉默、短发女的平静——平静在这车里，反而最反常。"
      }
    ],
    "beats": [
      {
        "type": "dialog",
        "visuals": [
          "assets/images/used/scenes/018.webp?v=4",
          "assets/images/used/scenes/027.webp",
          "assets/images/used/scenes/027.webp"
        ],
        "lines": [
          [
            "none",
            "你缩进后座，木相框抵着膝盖。"
          ],
          [
            "inner",
            "坐稳的第一刻，你下意识看向前排。"
          ],
          [
            "inner",
            "前排挡着一层透明硬隔板。你贴近边缘，试着看清方向盘那一侧。"
          ]
        ]
      },
      {
        "type": "hint",
        "text": "确认【右前方 · 方向盘】后有没有人。"
      },
      {
        "type": "explore",
        "need": 1,
        "require": [
          "driver9"
        ]
      },
      {
        "type": "dialog",
        "visuals": [
          "assets/images/used/scenes/027.webp",
          "assets/images/used/scenes/027.webp",
          "assets/images/used/scenes/028.webp",
          "assets/images/used/scenes/028.webp"
        ],
        "lines": [
          [
            "gu",
            "方向盘后没人。前排能过去吗？"
          ],
          [
            "woman",
            "隔板没有活动口，前门也打不开。别再往那边挤。"
          ],
          [
            "woman",
            "我不知道它怎么开。先把后门拉上，避开那张脸。"
          ],
          [
            "inner",
            "什么意思……"
          ]
        ]
      },
      {
        "type": "fx",
        "do": "engine"
      },
      {
        "type": "dialog",
        "visuals": [
          "assets/images/used/scenes/028.webp"
        ],
        "lines": [
          [
            "none",
            "猛然间，没有司机的汽车自己发动了。"
          ]
        ]
      },
      {
        "type": "flag",
        "id": "self_drive"
      },
      {
        "type": "hint",
        "text": "先用衣袖遮住后窗上半部，低头从下沿窄缝确认短发男的情况；不要追看玻璃里的脸。"
      },
      {
        "type": "explore",
        "need": 1,
        "require": [
          "rearwin"
        ]
      },
      {
        "type": "dialog",
        "visuals": [
          "assets/images/used/scenes/025.webp?v=2",
          "assets/images/used/scenes/027.webp",
          "assets/images/used/scenes/028.webp",
          "assets/images/used/scenes/028.webp",
          "assets/images/used/scenes/025.webp?v=2",
          "assets/images/used/scenes/027.webp"
        ],
        "lines": [
          [
            "none",
            "窄缝里，短发男撑地的手忽然抬起，鞋尖一点点转向电梯。他没有朝车门挪动。"
          ],
          [
            "gu",
            "低头！别看那个！"
          ],
          [
            "none",
            "他没有应声，肩膀一歪，倒在车旁。你再看不到他捂着伤口的那只手。"
          ],
          [
            "none",
            "窄缝边缘又挤进一线弯曲的白影。你立刻垂下眼，短发女把衣袖压紧，没有让它显出整张脸。"
          ],
          [
            "none",
            "纸车拐过柱子。短发男和电梯一起消失在视线之外。"
          ],
          [
            "inner",
            "他还活着吗？你没有看清。"
          ]
        ]
      },
      {
        "type": "flag",
        "id": "man_fall"
      }
    ]
  },
  {
    "id": "S10",
    "chapter": "捌 · 是诡",
    "art": "carMoving",
    "ambient": "carMove",
    "goal": "他们知道些什么。听完——再<b>查一查手机</b>，<b>试一试车门</b>。",
    "hotspots": [
      {
        "id": "rec10",
        "label": "手机记录",
        "rect": [
          3,
          66,
          9,
          16
        ],
        "danger": true,
        "clicks": [
          "通话记录里没有老板刚才的来电，短信列表也空着。",
          "通讯录里的老板号码仍然存在。你拨回去，屏幕却始终停在“正在呼叫”。",
          "怀里的相框、颈边的汗都是真的，只有催你去开车的那条通知，找不到任何记录。"
        ],
        "flag": "call_norecord",
        "flagAt": 0
      },
      {
        "id": "handle10",
        "label": "车门把手",
        "rect": [
          90,
          64,
          9,
          8
        ],
        "danger": true,
        "clicks": [
          "你用剩下的相框挡住动作，悄悄握住门把用力一拉——车门纹丝不动，车窗也完全封死。",
          "用力一拉，车门纹丝不动。车窗也完全封死。",
          "刚救下你的车，转眼成了一只移动的牢笼。"
        ],
        "flag": "sealed_car",
        "flagAt": 0
      }
    ],
    "smells": [
      {
        "x": 50,
        "y": 45,
        "r": 10,
        "color": "malice",
        "label": "负面情绪·分层",
        "text": "车里的气味不断变换，全是负面情绪。大多是恐惧、害怕……甚至还有，恶意。",
        "deepText": "短发女袖口有冷汗味，黄发青年呼吸很急。那股薄荷铁锈味暂时淡了；淡下去不等于不会再来。"
      }
    ],
    "beats": [
      {
        "type": "dialog",
        "visuals": [
          "assets/images/used/scenes/028.webp",
          "assets/images/used/scenes/018.webp?v=4",
          "assets/images/used/scenes/028.webp",
          "assets/images/used/scenes/028.webp",
          "assets/images/used/scenes/029.webp",
          "assets/images/used/scenes/029.webp",
          "assets/images/used/scenes/029.webp",
          "assets/images/used/scenes/029.webp",
          "assets/images/used/scenes/023.webp"
        ],
        "lines": [
          [
            "yellow",
            "他倒下了。你看清没有？"
          ],
          [
            "gu",
            "没看清。你们认识他？"
          ],
          [
            "woman",
            "只在车门边见过。先别靠窗。"
          ],
          [
            "yellow",
            "你怎么会往这辆车里钻？"
          ],
          [
            "gu",
            "老板催我去公司办离职。他说我的车在负一层。"
          ],
          [
            "woman",
            "你上来时攥着钥匙。这辆车的锁孔，你找到了吗？"
          ],
          [
            "none",
            "你摊开掌心。钥匙只有一片窄窄的金属齿，套着出租屋的蓝色门禁扣。"
          ],
          [
            "inner",
            "这是家门钥匙。"
          ],
          [
            "woman",
            "想想今晚。你是怎么到殡仪馆的？"
          ]
        ]
      },
      {
        "type": "fx",
        "do": "stinger"
      },
      {
        "type": "dialog",
        "visuals": [
          "assets/images/used/scenes/030.webp",
          "assets/images/used/scenes/030.webp",
          "assets/images/used/scenes/029.webp",
          "assets/images/used/scenes/023.webp",
          "assets/images/used/scenes/031.webp?v=2",
          "assets/images/used/scenes/031.webp?v=2",
          "assets/images/used/scenes/030.webp"
        ],
        "lines": [
          [
            "none",
            "你想起司机替你打开后备厢，白花卡在车门缝里，你弯腰捡了起来。"
          ],
          [
            "gu",
            "出租车。我是坐出租车来的。"
          ],
          [
            "none",
            "掌心的钥匙硌得生疼。你根本没买过车。"
          ],
          [
            "gu",
            "可刚才，我连车停在哪个位置都记得。"
          ],
          [
            "none",
            "眼前的车门起了一道褶皱。黄色漆面褪下去，露出薄纸和交错的竹条。"
          ],
          [
            "inner",
            "一路闻到的纸、竹条和浆糊，全在这里。"
          ],
          [
            "none",
            "相框里父母的合照没有变化。变化的是你以为自己认得的那辆车。"
          ]
        ]
      },
      {
        "type": "flag",
        "id": "memory_back"
      },
      {
        "type": "flag",
        "id": "no_car"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "gu",
            "是电话把我引下来的？"
          ],
          [
            "woman",
            "先看记录。别因为我说什么，就换一套东西信。"
          ]
        ]
      },
      {
        "type": "explore",
        "need": 2,
        "require": [
          "rec10",
          "handle10"
        ]
      },
      {
        "type": "flag",
        "id": "fake_call"
      },
      {
        "type": "flag",
        "id": "setup"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "gu",
            "没有记录。电话、短信，全没了。门也打不开。"
          ],
          [
            "fat",
            "我的门也拉过了。省点力气。"
          ],
          [
            "gu",
            "电梯里那个，到底是什么？"
          ],
          [
            "woman",
            "我叫它诡。你愿意叫它裂口女也行，名字拦不住它。"
          ],
          [
            "gu",
            "它是不是因为他没上车，才找上他？"
          ],
          [
            "woman",
            "我不知道。我们只看见他一直盯着那张笑脸。别把猜的当成规矩。"
          ],
          [
            "gu",
            "我低头的时候，那股拉力松了。味道还在电梯口，镜子里的脸却到了跟前。"
          ],
          [
            "woman",
            "那就先避开反光。其他的，等有证据再说。"
          ]
        ]
      },
      {
        "type": "flag",
        "id": "ghost_named"
      },
      {
        "type": "flag",
        "id": "ghost_rule"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "yellow",
            "她刚才说谁上都行，哪知道你们会动刀。"
          ],
          [
            "woman",
            "我只看见还空着一处，催得太急了。"
          ],
          [
            "gu",
            "以后发现什么，先说清楚。"
          ],
          [
            "woman",
            "好。你也一样。"
          ],
          [
            "none",
            "你把开裂的相框玻璃朝下。父母的照片贴着胸口，木背抵在侧窗下。"
          ]
        ]
      },
      {
        "type": "flag",
        "id": "partner"
      }
    ],
    "contentRevision": 2
  },
  {
    "id": "S11",
    "contentRevision": 2,
    "chapter": "玖 · 闭店通知",
    "art": "carTask",
    "ambient": "carMove",
    "goal": "手机上多了条<b>诡异的语音条</b>。点开它。",
    "hotspots": [
      {
        "id": "voice",
        "label": "语音条",
        "rect": [
          21,
          44,
          30,
          23
        ],
        "danger": true,
        "clicks": [
          "语音条没有发件人，也没有任何来源，却毫无征兆地出现在屏幕上。你看了其他人一眼，点开语音。",
          "它毫无征兆地出现在你的手机屏幕上。",
          "你看了其他人一眼，点开语音。"
        ],
        "advance": true
      },
      {
        "id": "window11",
        "label": "车窗外",
        "rect": [
          12,
          16,
          25,
          30
        ],
        "clicks": [
          "雾外掠过几块商场招牌，字迹被路灯擦得发白。",
          "你看见“窦苞商场”四个字。入口已经落闸，员工门旁还亮着绿灯。"
        ]
      }
    ],
    "smells": [],
    "beats": [
      {
        "type": "fx",
        "do": "phoneBuzz"
      },
      {
        "type": "dialog",
        "lines": [
          [
            "none",
            "手机震了一下。一条没有发件人的语音，出现在黑着的屏幕上。"
          ],
          [
            "none",
            "车里另三部手机也亮了。"
          ]
        ]
      },
      {
        "type": "explore",
        "need": 1,
        "require": [
          "voice"
        ]
      },
      {
        "type": "dialog",
        "lines": [
          [
            "sys",
            "【请在窦苞商场里面存活二十四小时】"
          ],
          [
            "sys",
            "【状态：未开始】"
          ],
          [
            "sys",
            "请勿停留在镜面陈列区。"
          ],
          [
            "gu",
            "谁把这个发到我们手机上的？"
          ],
          [
            "woman",
            "我知道窦苞商场的镜面陈列区有一条封死的回风道，夜班图上没有标出来。别把那里的镜子当出口。"
        ]
        ]
      },
      {
        "type": "flag",
        "id": "task_voice"
      },
      {
        "type": "abyssPhone"
      },
      {
        "type": "chapterSummary",
        "id": "PROLOGUE"
      },
      {
        "type": "veil",
        "lines": [
          "第一章",
          "闭店后的窦苞商场"
        ]
      }
    ]
  }
];

const CHAPTER_INTRO = [
  "序章",
  "诡的味道"
];

/* 章节汇总卡片文案（供 chapterSummary 节拍引用）。
   文案放在 STORY 之外：章节标签仍由场景的 chapter 字段（壹—玖）承担。 */
const CHAPTER_SUMMARIES = {
  "PROLOGUE": {
    "title": "序章 · 章节汇总",
    "sub": "诡的味道",
    "sections": [
      {
        "heading": "历程",
        "items": [
          "父母的后事刚办完，凌晨的殡仪馆里，一通辞退电话让你去负一层取车。",
          "车库里那辆「你的车」，是纸、竹条和浆糊扎成的冥车；争车的短发男持刀行凶，被你反手夺刀刺倒。",
          "裂口女循着电梯逼近，笑脸先出现在镜面里；你避开反光退入后座，短发男没能上车。",
          "没有司机的冥车自行发动，载着四个活人穿过浓雾，停在窦苞商场的卸货坡道前。"
        ]
      },
      {
        "heading": "已确认",
        "items": [
          "你从未买过车：手里是出租屋的门禁扣，来殡仪馆坐的是出租车。",
          "辞退来电在手机里查无记录；四部手机同时收到的闭店通知，同样找不到发件人。",
          "注视镜中的笑脸会被牵引；低头，或用相框木背遮住反光，牵引就会松开。"
        ]
      },
      {
        "heading": "未解",
        "items": [
          "是谁动了你的认知，让你把纸车认成自己的车，还替你压下了怀疑。",
          "没上车的短发男倒在了车旁。不登车的人，是不是只有这一个结局。",
          "值班名单上没有你们四个人的名字，第六栏的墨迹还没有干。"
        ]
      }
    ]
  }
};

const INTRO_WARNING = [
  "尊敬的用户",
  "您好！",
  "本作品设计部分恐怖刺激场面",
  "可能会引起身体不适",
  "未满十八周岁的未成年人",
  "需在家长监护下进行",
  "同时建议对刺激、惊吓内容敏感的",
  "退出相关内容体验",
  "请仔细阅读本提示",
  "并在同意的情况下进入体验"
];

const INTRO_QUOTE = [
  "与善人居，如入芝兰之室，",
  "久而不闻其香，即与之化矣",
  "与不善人居，如入鲍鱼之肆，",
  "久而不闻其臭，亦与之化矣"
];

const INTRO_QUOTE_CREDIT = "——《孔子家语》";
