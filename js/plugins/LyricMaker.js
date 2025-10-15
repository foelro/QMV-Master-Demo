//=============================================================================
// LyricMaker
//=============================================================================

var Imported = Imported || {};
Imported.LyricMaker = '1.0.0';

/*:
 * @plugindesc <LyricMaker> Generate random song lyrics with rhyme and structure
 * @author Cursor Agent
 * @version 1.0.0
 *
 * @param Default Style
 * @text Default Style
 * @type select
 * @option Pop
 * @option Rap
 * @option Rock
 * @default Pop
 *
 * @param Verses
 * @type number
 * @min 1
 * @max 8
 * @default 2
 *
 * @param Verse Lines
 * @type number
 * @min 2
 * @max 16
 * @default 8
 *
 * @param Verse Rhyme Scheme
 * @type select
 * @option ABAB
 * @option AABB
 * @option AAAA
 * @option ABCB
 * @default ABAB
 *
 * @param Chorus Repeats
 * @type number
 * @min 1
 * @max 8
 * @default 2
 *
 * @param Chorus Lines
 * @type number
 * @min 2
 * @max 16
 * @default 4
 *
 * @param Chorus Rhyme Scheme
 * @type select
 * @option AABB
 * @option ABAB
 * @option AAAA
 * @option ABCB
 * @default AABB
 *
 * @param Allow Save to File
 * @type boolean
 * @default true
 *
 * @param Output Folder
 * @type string
 * @default lyrics
 *
 * @help
 * ==========================================================================
 * LyricMaker - Random Song Lyric Generator
 * ==========================================================================
 * Plugin Commands:
 *  - LyricMaker generate [topic words here] key:value key:value ...
 *      Keys (optional): style:Pop|Rap|Rock verses:# verselines:# choruslines:#
 *                       choruses:# vrhyme:ABAB crhyme:AABB seed:123
 *    Example:
 *      LyricMaker generate "midnight city" style:Rock verses:2 verselines:8 vrhyme:ABAB choruses:2 choruslines:4 crhyme:AABB
 *
 *  - LyricMaker show
 *      Opens a scrollable scene to view the last generated lyrics.
 *
 *  - LyricMaker toVar n
 *      Stores the full lyrics text into variable n.
 *
 *  - LyricMaker save [optional-filename]
 *      Saves lyrics to /[Output Folder]/file.txt (NW.js only). If no filename
 *      is given, a timestamped filename is used.
 *
 *  - LyricMaker clear
 *      Clears the last generated lyrics.
 *
 * Notes:
 *  - If no topic is provided, a topic will be inferred from word banks.
 *  - This plugin is self-contained and does not require external files.
 */

(function() {
  'use strict';

  var params = PluginManager.parameters('LyricMaker');
  function toInt(val, d) { var n = parseInt(val); return isNaN(n) ? d : n; }
  function toBool(val, d) {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') return val.toLowerCase() === 'true';
    return !!d;
  }

  var LM = {
    defaultStyle: String(params['Default Style'] || 'Pop'),
    verses: toInt(params['Verses'], 2),
    verseLines: toInt(params['Verse Lines'], 8),
    verseRhyme: String(params['Verse Rhyme Scheme'] || 'ABAB'),
    chorusRepeats: toInt(params['Chorus Repeats'], 2),
    chorusLines: toInt(params['Chorus Lines'], 4),
    chorusRhyme: String(params['Chorus Rhyme Scheme'] || 'AABB'),
    allowSave: toBool(params['Allow Save to File'], true),
    outputFolder: String(params['Output Folder'] || 'lyrics'),

    last: {
      title: '',
      topic: '',
      style: 'Pop',
      text: '',
      lines: []
    }
  };

  // Basic word banks and rhyme families
  var WORDS = {
    adj: ['wild','endless','golden','lonely','restless','endless','quiet','burning','empty','electric','broken','bright','midnight','ancient','fragile','fearless','sacred','hollow','endearing','timeless'],
    nouns: ['heart','city','sky','ocean','road','dream','fire','river','storm','night','light','shadow','rain','fever','silence','echo','chorus','song','story','memory'],
    verbs: ['chase','carry','hold','follow','find','lose','break','burn','feel','breathe','sing','fight','run','hide','wander','travel','reach','keep','hear','save'],
    gerunds: ['chasing','falling','running','fighting','dreaming','singing','hiding','burning','drifting','dancing','searching','rising','flying','glowing'],
    feelings: ['hope','love','pain','faith','fear','longing','freedom','joy','sorrow','passion'],
    places: ['streets','shores','highways','runways','subways','horizon','dancefloor','backstage','mountains','valleys','cities','alleys'],
    times: ['tonight','today','forever','again','someday','right now','till dawn','all night','till the end'],
    pronouns: ['we','you','I','they','us']
  };

  var RHYMES = {
    AY: ['day','way','stay','play','say','away','okay','today','delay'],
    IGHT: ['night','light','bright','sight','might','fight','alright'],
    EE: ['me','be','see','free','we','tree','glee','agree'],
    ORE: ['more','before','door','core','shore','explore','ignore'],
    INE: ['line','shine','fine','divine','mine','sign'],
    IME: ['time','rhyme','prime','sublime','climb'],
    OUND: ['sound','ground','found','around','bound'],
    ALL: ['all','fall','call','wall','small','tall'],
    AIR: ['air','care','share','stare','fair','flare'],
    UN: ['sun','fun','run','done','one'],
    OVE: ['love','above','dove','glove']
  };

  function randomChoice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

  function seededRandom(seed) {
    // Simple LCG for repeatable sequences
    var m = 0x80000000, a = 1103515245, c = 12345;
    var state = (seed >>> 0) || 1;
    return function() {
      state = (a * state + c) % m;
      return state / (m - 1);
    };
  }

  function buildTemplates(style) {
    var base = [
      '{pronoun} {verb} through the {place} till the {rhyme}',
      'Your {noun} feels so {adj}, say my name, {rhyme}',
      'I keep {gerund} for {topic}, every {time} {rhyme}',
      'Let the {noun} be our guide, shining {rhyme}',
      'Hold me close and don\'t let go, {rhyme}',
      'Under the {adj} {sky}, we whisper {rhyme}'
    ];
    var rap = [
      'On the beat I {verb}, truth hits like {rhyme}',
      'From the {place} to the stage, we rise {rhyme}',
      'Every bar is a scar and a star {rhyme}',
      '{pronoun} been {gerund} all {time}, still grind {rhyme}',
      'Lights low, hands high, we fly {rhyme}'
    ];
    var rock = [
      'Turn the amps to eleven, we burn {rhyme}',
      'Thunder in my veins when you say {rhyme}',
      'Roads running wild and we\'re free {rhyme}',
      'Hands in the air, we don\'t care {rhyme}',
      'Through the {adj} night we ride {rhyme}'
    ];
    if (String(style).toLowerCase() === 'rap') return base.concat(rap);
    if (String(style).toLowerCase() === 'rock') return base.concat(rock);
    return base;
  }

  function fillTemplate(tpl, dict) {
    return tpl.replace(/\{(\w+)\}/g, function(_, key) {
      return dict[key] != null ? String(dict[key]) : '';
    });
  }

  function buildRhymePlan(lines, scheme, rng) {
    var plan = new Array(lines);
    scheme = (scheme || 'ABAB').toUpperCase();
    if (!/^[A-Z]+$/.test(scheme)) scheme = 'ABAB';
    var familyKeys = Object.keys(RHYMES);
    var letterToFamily = {};
    var usedFamilies = [];
    for (var i = 0; i < lines; i++) {
      var letter = scheme[i % scheme.length];
      if (!letterToFamily[letter]) {
        // choose an unused family for new letter
        var fam;
        for (var tries = 0; tries < 8; tries++) {
          fam = familyKeys[Math.floor((rng ? rng() : Math.random()) * familyKeys.length) | 0];
          if (usedFamilies.indexOf(fam) === -1) break;
        }
        letterToFamily[letter] = fam;
        usedFamilies.push(fam);
      }
      var family = RHYMES[letterToFamily[letter]];
      plan[i] = { letter: letter, familyKey: letterToFamily[letter], family: family.slice() };
    }
    return plan;
  }

  function chooseRhymeWord(bucket, rng) {
    if (!bucket || bucket.length === 0) return 'love';
    var index = Math.floor((rng ? rng() : Math.random()) * bucket.length);
    return bucket.splice(index, 1)[0];
  }

  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function generateStanza(options, isChorus, rng) {
    var lines = options.lines;
    var scheme = options.scheme;
    var style = options.style || LM.defaultStyle;
    var topic = options.topic || randomChoice(WORDS.nouns);
    var templates = buildTemplates(style);
    var rhymePlan = buildRhymePlan(lines, scheme, rng);

    var stanza = [];
    for (var i = 0; i < lines; i++) {
      var rhymeWord = chooseRhymeWord(rhymePlan[i].family, rng) || randomChoice(RHYMES.AY);
      var dict = {
        pronoun: randomChoice(WORDS.pronouns),
        verb: randomChoice(WORDS.verbs),
        place: randomChoice(WORDS.places),
        noun: randomChoice(WORDS.nouns),
        adj: randomChoice(WORDS.adj),
        gerund: randomChoice(WORDS.gerunds),
        time: randomChoice(WORDS.times),
        topic: topic,
        rhyme: rhymeWord,
        sky: 'sky'
      };
      var tpl = templates[Math.floor((rng ? rng() : Math.random()) * templates.length) | 0];
      var line = fillTemplate(tpl, dict);
      // Keep lines relatively short
      if (line.length > 64) line = line.slice(0, 61) + '...';
      stanza.push(capitalize(line));
    }
    return stanza;
  }

  function makeTitle(topic, rng) {
    var suffixFamilies = [RHYMES.OOVE, RHYMES.IGHT, RHYMES.AY, RHYMES.EE, RHYMES.INE, RHYMES.ORE].filter(Boolean);
    var fam = suffixFamilies[Math.floor((rng ? rng() : Math.random()) * suffixFamilies.length) | 0];
    var tail = fam ? fam[Math.floor((rng ? rng() : Math.random()) * fam.length) | 0] : 'Dreams';
    var base = topic ? String(topic).split(/\s+/).slice(0, 2).map(capitalize).join(' ') : capitalize(randomChoice(WORDS.nouns));
    return (base + ' ' + capitalize(tail)).trim();
  }

  function generateLyrics(opts) {
    opts = opts || {};
    var style = opts.style || LM.defaultStyle;
    var verses = Math.max(1, opts.verses != null ? opts.verses : LM.verses);
    var verseLines = Math.max(2, opts.verseLines != null ? opts.verseLines : LM.verseLines);
    var chorusLines = Math.max(2, opts.chorusLines != null ? opts.chorusLines : LM.chorusLines);
    var chorusRepeats = Math.max(1, opts.chorusRepeats != null ? opts.chorusRepeats : LM.chorusRepeats);
    var verseRhyme = opts.verseRhyme || LM.verseRhyme;
    var chorusRhyme = opts.chorusRhyme || LM.chorusRhyme;
    var topic = opts.topic || '';
    var seed = opts.seed;

    var rng = seed != null ? seededRandom(seed) : null;

    // Build chorus once and reuse
    var chorus = generateStanza({ lines: chorusLines, scheme: chorusRhyme, style: style, topic: topic }, true, rng);

    var lines = [];
    var title = makeTitle(topic, rng);
    lines.push('[Title] ' + title);

    for (var v = 1; v <= verses; v++) {
      lines.push('');
      lines.push('[Verse ' + v + ']');
      var verse = generateStanza({ lines: verseLines, scheme: verseRhyme, style: style, topic: topic }, false, rng);
      lines = lines.concat(verse);

      lines.push('');
      lines.push('[Chorus]');
      for (var r = 0; r < chorusRepeats; r++) {
        lines = lines.concat(chorus);
        if (r < chorusRepeats - 1) lines.push('');
      }
    }

    var text = lines.join('\n');

    LM.last = {
      title: title,
      topic: topic,
      style: style,
      text: text,
      lines: lines
    };

    return text;
  }

  // Window to display lyrics as a scrollable list
  function Window_LyricList() {
    this.initialize.apply(this, arguments);
  }
  Window_LyricList.prototype = Object.create(Window_Selectable.prototype);
  Window_LyricList.prototype.constructor = Window_LyricList;
  Window_LyricList.prototype.initialize = function(x, y, width, height) {
    Window_Selectable.prototype.initialize.call(this, x, y, width, height);
    this._lines = [];
    this.refresh();
    this.activate();
  };
  Window_LyricList.prototype.setText = function(text) {
    var lines = String(text || '').split(/\n/);
    this._lines = lines;
    this.createContents();
    this.refresh();
  };
  Window_LyricList.prototype.maxItems = function() {
    return this._lines.length;
  };
  Window_LyricList.prototype.drawItem = function(index) {
    var rect = this.itemRectForText(index);
    this.resetTextColor();
    var text = this._lines[index] || '';
    if (/^\[.*\]/.test(text)) {
      this.changeTextColor(this.systemColor());
    }
    this.drawText(text, rect.x, rect.y, rect.width);
    this.resetTextColor();
  };

  // Scene to show lyrics
  function Scene_LyricMaker() {
    this.initialize.apply(this, arguments);
  }
  Scene_LyricMaker.prototype = Object.create(Scene_MenuBase.prototype);
  Scene_LyricMaker.prototype.constructor = Scene_LyricMaker;
  Scene_LyricMaker.prototype.initialize = function() {
    Scene_MenuBase.prototype.initialize.call(this);
  };
  Scene_LyricMaker.prototype.create = function() {
    Scene_MenuBase.prototype.create.call(this);
    var margin = 24;
    var ww = Graphics.boxWidth - margin * 2;
    var wh = Graphics.boxHeight - margin * 2;
    var wx = margin;
    var wy = margin;
    this._window = new Window_LyricList(wx, wy, ww, wh);
    this._window.setHandler('cancel', this.popScene.bind(this));
    this.addWindow(this._window);
    var text = LM.last.text || generateLyrics({});
    this._window.setText(text);
  };

  // Plugin command handling
  var Alias_Game_Interpreter_pluginCommand = Game_Interpreter.prototype.pluginCommand;
  Game_Interpreter.prototype.pluginCommand = function(command, args) {
    Alias_Game_Interpreter_pluginCommand.call(this, command, args);
    if (String(command).toLowerCase() === 'lyricmaker') {
      LM_pluginCommand(args);
    }
  };

  function LM_parseArgs(args) {
    // args: [free text tokens, key:value, key:value, ...]
    var out = { free: [], kv: {} };
    for (var i = 0; i < args.length; i++) {
      var a = String(args[i]);
      if (/^[^:]+:.+$/.test(a)) {
        var idx = a.indexOf(':');
        var k = a.slice(0, idx).trim().toLowerCase();
        var v = a.slice(idx + 1).trim();
        out.kv[k] = v;
      } else {
        out.free.push(a);
      }
    }
    return out;
  }

  function LM_pluginCommand(args) {
    args = args || [];
    var sub = (args[0] || '').toLowerCase();
    if (sub === 'generate' || sub === 'gen') {
      var rest = args.slice(1);
      var parsed = LM_parseArgs(rest);
      var topic = parsed.free.join(' ').replace(/^\"|\"$/g, '').replace(/^\'|\'$/g, '');
      var style = parsed.kv.style || LM.defaultStyle;
      var verses = parsed.kv.verses != null ? parseInt(parsed.kv.verses) : null;
      var verseLines = parsed.kv.verselines != null ? parseInt(parsed.kv.verselines) : null;
      var chorusLines = parsed.kv.choruslines != null ? parseInt(parsed.kv.choruslines) : null;
      var chorusRepeats = parsed.kv.choruses != null ? parseInt(parsed.kv.choruses) : null;
      var vrhyme = parsed.kv.vrhyme || null;
      var crhyme = parsed.kv.crhyme || null;
      var seed = parsed.kv.seed != null ? parseInt(parsed.kv.seed) : null;
      generateLyrics({
        topic: topic,
        style: style,
        verses: verses,
        verseLines: verseLines,
        chorusLines: chorusLines,
        chorusRepeats: chorusRepeats,
        verseRhyme: vrhyme,
        chorusRhyme: crhyme,
        seed: seed
      });
    } else if (sub === 'show') {
      SceneManager.push(Scene_LyricMaker);
    } else if (sub === 'save') {
      var filename = (args[1] || '').trim();
      LM_saveToFile(filename);
    } else if (sub === 'tovar' || sub === 'var' || sub === 'setvar') {
      var id = parseInt(args[1]);
      if (!isNaN(id)) $gameVariables.setValue(id, LM.last.text || '');
    } else if (sub === 'clear') {
      LM.last = { title: '', topic: '', style: LM.defaultStyle, text: '', lines: [] };
    } else {
      // If no subcommand, treat the rest as a quick generate+show topic
      var topicQuick = args.join(' ');
      generateLyrics({ topic: topicQuick });
      SceneManager.push(Scene_LyricMaker);
    }
  }

  function LM_saveToFile(filename) {
    if (!LM.allowSave) return;
    try {
      if (Utils && Utils.isNwjs && Utils.isNwjs()) {
        var fs = require('fs');
        var path = require('path');
        var base = path.dirname(process.mainModule.filename || process.execPath);
        var folder = path.join(base, LM.outputFolder || 'lyrics');
        if (!fs.existsSync(folder)) fs.mkdirSync(folder);
        var name = filename && filename.length ? filename : LM_autoname() + '.txt';
        var filePath = path.join(folder, name);
        fs.writeFileSync(filePath, LM.last.text || '', 'utf8');
        console.log('[LyricMaker] Saved to ' + filePath);
      } else {
        console.warn('[LyricMaker] Save only available on NW.js');
      }
    } catch (e) {
      console.error(e);
    }
  }

  function LM_autoname() {
    var d = new Date();
    var z = function(n) { return (n < 10 ? '0' : '') + n; };
    return 'lyrics-' + d.getFullYear() + z(d.getMonth()+1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds());
  }

  // Expose API on global for event script calls
  window.LyricMaker = {
    generate: generateLyrics,
    show: function() { SceneManager.push(Scene_LyricMaker); },
    save: LM_saveToFile,
    last: function() { return LM.last; }
  };
})();
