(function polyfill() {
  const relList = document.createElement("link").relList;
  if (relList && relList.supports && relList.supports("modulepreload")) return;
  for (const link2 of document.querySelectorAll('link[rel="modulepreload"]')) processPreload(link2);
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type !== "childList") continue;
      for (const node of mutation.addedNodes) if (node.tagName === "LINK" && node.rel === "modulepreload") processPreload(node);
    }
  }).observe(document, {
    childList: true,
    subtree: true
  });
  function getFetchOpts(link2) {
    const fetchOpts = {};
    if (link2.integrity) fetchOpts.integrity = link2.integrity;
    if (link2.referrerPolicy) fetchOpts.referrerPolicy = link2.referrerPolicy;
    if (link2.crossOrigin === "use-credentials") fetchOpts.credentials = "include";
    else if (link2.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
    else fetchOpts.credentials = "same-origin";
    return fetchOpts;
  }
  function processPreload(link2) {
    if (link2.ep) return;
    link2.ep = true;
    const fetchOpts = getFetchOpts(link2);
    fetch(link2.href, fetchOpts);
  }
})();
class TextOutput {
  blockSep;
  leafText;
  text = "";
  started = false;
  constructor(blockSep, leafText) {
    this.blockSep = blockSep;
    this.leafText = leafText;
  }
  serialize(node) {
    let nodeText = node.isPlot ? null : node.isText ? node.param : node.type.spec.toText ? node.type.spec.toText(node) : this.leafText ? this.leafText(node) : "";
    if (node.isLeaf ? node.isBlock && nodeText : node.isTextblock)
      this.openBlock();
    if (nodeText != null) {
      this.text += nodeText;
      this.started = true;
    }
    return nodeText != null;
  }
  openBlock() {
    if (this.started)
      this.text += this.blockSep;
    else
      this.started = true;
  }
}
class SchemaError extends Error {
}
class ValidationError extends Error {
}
const Token = /* @__PURE__ */ (function(Token2) {
  (function(Type) {
    Type[Type["Open"] = 0] = "Open";
    Type[Type["Close"] = 1] = "Close";
    Type[Type["Node"] = 2] = "Node";
  })(Token2.Type || (Token2.Type = {}));
  Token2.End = {
    tokenType: Token2.Type.Close,
    toString() {
      return "[end]";
    },
    toJSON() {
      return ".";
    }
  };
  function fromJSON(schema, value) {
    if (value === ".")
      return Token2.End;
    if (!value || typeof value.type != "string")
      throw new ValidationError("Invalid slice JSON");
    let type = schema.getNode(value.type);
    return type?.isLeaf || "content" in value ? schema.nodeFromJSON(value) : schema.tagFromJSON(value);
  }
  Token2.fromJSON = fromJSON;
  return Token2;
})({});
class Slice {
  content;
  context;
  length;
  constructor(content, context) {
    this.content = content;
    this.context = context;
    this.length = content.reduce((l, e) => l + (e.tokenType == Token.Type.Node ? e.length : 1), 0);
  }
  static of(content, context) {
    return content.length || context && context.length ? new Slice(content, context || Slice.empty.context) : Slice.empty;
  }
  concat(other) {
    return new Slice(Slice.concat(this.content, other.content), this.context);
  }
  textContent(options = {}) {
    let { blockSeparator = "\n", leafText } = options;
    let out = new TextOutput(blockSeparator, leafText == null ? void 0 : typeof leafText == "string" ? () => leafText : leafText);
    for (let tok of this.content) {
      if (tok.tokenType == Token.Type.Open) {
        if (tok.isTextblock)
          out.openBlock();
      } else if (tok.tokenType == Token.Type.Node) {
        if (tok.isLeaf)
          out.serialize(tok);
        else
          tok.iterate((node) => !out.serialize(node));
      }
    }
    return out.text;
  }
  static empty = /* @__PURE__ */ (() => new Slice([], []))();
  toString() {
    return `<${this.content.join()}>`;
  }
  static get(doc2, from, to) {
    return new Slice(doc2.slice(from, to), doc2.contextAt(from));
  }
  static run(tokens, track, startPos = 0) {
    let pos = startPos;
    for (let elt of tokens) {
      if (elt.tokenType == Token.Type.Open)
        track.open(elt, pos++);
      else if (elt.tokenType == Token.Type.Node) {
        track.node(elt, pos);
        pos += elt.length;
      } else
        track.close(pos++);
    }
  }
  static concat(a, b) {
    let tokens = a.slice();
    let i = 0;
    if (a.length && b.length && b[0].tokenType == Token.Type.Node && a[a.length - 1].tokenType == Token.Type.Node) {
      b[0].pushTo(tokens);
      i = 1;
    }
    for (; i < b.length; i++)
      tokens.push(b[i]);
    return tokens;
  }
  static slice(tokens, from, to = 1e9) {
    if (from == to)
      return Slice.empty.content;
    let result = [], off = 0;
    for (let elt of tokens) {
      let start = off;
      off += elt.tokenType == Token.Type.Node ? elt.length : 1;
      if (off <= from)
        continue;
      if (start < from || off > to) {
        let inner = elt.sliceInner(Math.max(0, from - start), Math.min(elt.length, to - start));
        for (let elt2 of inner)
          result.push(elt2);
      } else {
        result.push(elt);
      }
      if (off >= to)
        break;
    }
    return result;
  }
  static eq(a, b) {
    if (a.length != b.length)
      return false;
    for (let i = 0; i < a.length; i++) {
      let tA = a[i], tB = b[i];
      if (tA.tokenType != tB.tokenType || tA.tokenType != Token.Type.Close && !tA.eq(tB))
        return false;
    }
    return true;
  }
}
const noChildren$1 = [];
class Elt {
  tagName;
  attrs;
  children;
  constructor(tagName, attrs, children) {
    this.tagName = tagName;
    this.attrs = attrs;
    this.children = children;
  }
  static create(tagName, attrs, children) {
    return new Elt(tagName, attrs, children);
  }
  static mk(name, arg1, arg2) {
    let [attrs, children] = arg2 ? [Attributes.read(arg1), arg2] : !arg1 ? [Attributes.none, noChildren$1] : Array.isArray(arg1) ? [Attributes.none, arg1] : [Attributes.read(arg1), noChildren$1];
    if (children.length == 1 && children[0] === 0)
      children = Elt.hole;
    return new Elt(name, attrs, children);
  }
  get hasContent() {
    return this.children.some((ch) => ch === 0 || ch instanceof Elt && ch.hasContent);
  }
  eqTag(elt) {
    return elt.tagName == this.tagName && Attributes.eq(this.attrs, elt.attrs);
  }
  eqChildren(elt) {
    if (elt.children == this.children)
      return true;
    if (this.children.length != elt.children.length)
      return false;
    for (let i = 0; i < this.children.length; i++) {
      let a = this.children[i], b = elt.children[i];
      if (a !== b && (!a || !b || typeof a != "object" || typeof b != "object" || a.constructor != b.constructor || !a.eq || !a.eq(b)))
        return false;
    }
    return true;
  }
  eq(other) {
    return other instanceof Elt && this.eqTag(other) && this.eqChildren(other);
  }
  outerDOM(doc2 = document) {
    let { tagName: name, attrs } = this;
    let dom = /^svg:/.test(name) ? doc2.createElementNS("http://www.w3.org/2000/svg", name.slice(4)) : /^math:/.test(name) ? doc2.createElementNS("http://www.w3.org/1998/Math/MathML", name.slice(5)) : doc2.createElement(name);
    for (let i = 0; i < attrs.length; )
      dom.setAttribute(attrs[i++], attrs[i++]);
    return dom;
  }
  wrap(wrapper, target) {
    if (target) {
      let added = this.modifyBySelector(wrapper, target);
      if (added)
        return added;
    }
    return wrapper.fill([this]);
  }
  addAttrs(attrs, target) {
    if (target) {
      let added = this.modifyBySelector(attrs, target);
      if (added)
        return added;
    }
    return Elt.create(this.tagName, Attributes.merge(this.attrs, attrs), this.children);
  }
  fill(content) {
    let children = [];
    for (let ch of this.children) {
      if (ch === 0) {
        for (let c of content)
          children.push(c);
      } else if (ch instanceof Elt && ch.hasContent) {
        children.push(ch.fill(content));
      } else {
        children.push(ch);
      }
    }
    return new Elt(this.tagName, this.attrs, children);
  }
  modifyBySelector(mod, target) {
    if (target.match(this))
      return mod instanceof Elt ? mod.fill([this]) : this.addAttrs(mod);
    for (let i = 0; i < this.children.length; i++) {
      let ch = this.children[i], matched;
      if (ch instanceof Elt && (matched = ch.modifyBySelector(mod, target))) {
        let copy2 = this.children.slice();
        copy2[i] = matched;
        return Elt.create(this.tagName, this.attrs, copy2);
      }
    }
    return null;
  }
  toHTML() {
    return toHTML(this);
  }
  toDOM(doc2) {
    return toDOM(this, doc2);
  }
  static empty = [];
  static hole = [0];
}
const selfClosing = /* @__PURE__ */ (() => /* @__PURE__ */ new Set([
  "area",
  "base",
  "br",
  "col",
  "command",
  "embed",
  "frame",
  "hr",
  "img",
  "input",
  "keygen",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
  "menuitem"
]))();
Elt = /* @__PURE__ */ (function(Elt2) {
  class Fragment {
    content;
    constructor(content) {
      this.content = content;
    }
    static create(content) {
      return new Fragment(content);
    }
    toHTML() {
      return toHTML(this);
    }
    toDOM(doc2) {
      let frag = getDoc(doc2).createDocumentFragment();
      for (let ch of this.content)
        frag.appendChild(toDOM(ch, doc2));
      return frag;
    }
  }
  Elt2.Fragment = Fragment;
  class Selector {
    tag;
    classes;
    constructor(tag, classes) {
      this.tag = tag;
      this.classes = classes;
    }
    eq(other) {
      return other.tag == this.tag && this.classes.length == other.classes.length && this.classes.every((c, i) => c == other.classes[i]);
    }
    match(elt) {
      if (this.tag && elt.tagName != this.tag)
        return false;
      if (this.classes.length) {
        let tagCls = Attributes.get(elt.attrs, "class");
        if (!tagCls)
          return false;
        let pieces = tagCls.split(/ +/);
        for (let cls of this.classes)
          if (!pieces.includes(cls))
            return false;
      }
      return true;
    }
    static parse(selector) {
      let m, tag = null, classes = [], txt = selector;
      if (m = /^[\w\d\-_\u0c00-\uffff]+/.exec(txt)) {
        tag = m[0];
        txt = txt.slice(m[0].length);
      }
      while (m = /^\.[\w\d\-_\u0c00-\uffff]+/.exec(txt)) {
        classes.push(m[0].slice(1));
        txt = txt.slice(m[0].length);
      }
      if (txt)
        throw new Error("Invalid element selector " + selector);
      return new Selector(tag, classes);
    }
  }
  Elt2.Selector = Selector;
  return Elt2;
})(Elt);
function toHTML(content) {
  let html = "";
  function scan(elt) {
    if (typeof elt == "string") {
      html += elt.replace(/[<&]/g, (ch) => ch == "<" ? "&lt;" : "&amp;");
      return;
    } else if (elt === 0) {
      return;
    }
    let { tagName: name, attrs } = elt, svg, math;
    if (svg = /^svg:/.test(name))
      name = name.slice(4);
    if (math = /^math:/.test(name))
      name = name.slice(5);
    if (svg && name == "svg")
      html += `<svg xmlns="http://www.w3.org/2000/svg"`;
    if (math && name == "math")
      html += `<math xmlns="http://www.w3.org/1998/Math/MathML"`;
    else
      html += `<${name}`;
    for (let i = 0; i < attrs.length; ) {
      let name2 = attrs[i++], val = attrs[i++];
      html += ` ${name2}="${val.replace(/["&]/g, (ch) => ch == '"' ? "&quot;" : "&amp;")}"`;
    }
    if ((math || svg) && !elt.children.length) {
      html += "/>";
    } else if (!math && !svg && selfClosing.has(name)) {
      html += ">";
    } else {
      html += ">";
      for (let ch of elt.children)
        scan(ch);
      html += `</${name}>`;
    }
  }
  if (content instanceof Elt.Fragment)
    for (let elt of content.content)
      scan(elt);
  else
    scan(content);
  return html;
}
function getDoc(doc2) {
  if (doc2)
    return doc2;
  if (typeof document != "object" || !document.createElement)
    throw new Error("No document available");
  return document;
}
function toDOM(elt, doc2) {
  doc2 = getDoc(doc2);
  if (typeof elt == "string") {
    return doc2.createTextNode(elt);
  } else {
    let dom = elt.outerDOM(doc2);
    let target = elt.tagName == "template" ? dom.content : dom;
    for (let ch of elt.children)
      if (ch !== 0)
        target.appendChild(toDOM(ch, doc2));
    return dom;
  }
}
const Attributes = /* @__PURE__ */ (function(Attributes2) {
  Attributes2.none = [];
  function eq(a, b) {
    if (a == b)
      return true;
    if (a.length != b.length)
      return false;
    for (let i = 0; i < a.length; i++)
      if (a[i] != b[i])
        return false;
    return true;
  }
  Attributes2.eq = eq;
  function compare(a, b) {
    for (let iA = 0, iB = 0, score = 0; ; ) {
      if (iA < a.length && iB < b.length && a[iA] == b[iB]) {
        if (a[iA + 1] != b[iB + 1])
          score--;
        iA += 2;
        iB += 2;
      } else if (iA < a.length && (iB == b.length || a[iA] < b[iB])) {
        score--;
        iA += 2;
      } else if (iB < b.length) {
        score--;
        iB += 2;
      } else {
        return score;
      }
    }
  }
  Attributes2.compare = compare;
  function merge(a, b) {
    if (!a.length)
      return b;
    if (!b.length)
      return a;
    let result = [];
    for (let iA = 0, iB = 0; ; ) {
      let kA = iA < a.length ? a[iA] : null, kB = iB < b.length ? b[iB] : null;
      if (kA == kB) {
        if (kA == null)
          return result;
        let value = b[iB + 1];
        if (kA == "class")
          value = a[iA + 1] + " " + value;
        else if (kA == "style")
          value = a[iA + 1] + ";" + value;
        result.push(kA, value);
        iA += 2;
        iB += 2;
      } else if (kA != null && (kB == null || kA < kB)) {
        result.push(kA, a[iA + 1]);
        iA += 2;
      } else {
        result.push(kB, b[iB + 1]);
        iB += 2;
      }
    }
  }
  Attributes2.merge = merge;
  function push(a, name, value) {
    let i = 0;
    while (i < a.length && a[i] < name)
      i += 2;
    if (i < a.length && a[i] == name) {
      if (name == "class")
        a[i + 1] += " " + value;
      else if (name == "style")
        a[i + 1] += ";" + value;
      else
        a[i + 1] = value;
    } else {
      a.splice(i, 0, name, value);
    }
  }
  Attributes2.push = push;
  function read(obj) {
    let result = [];
    for (let prop in obj)
      if (prop != "_") {
        let value = obj[prop];
        if (value != null) {
          if (/^style\//.test(prop)) {
            value = prop.slice(6) + ": " + value;
            prop = "style";
          }
          Attributes2.push(result, prop, value);
        }
      }
    return result.length ? result : Attributes2.none;
  }
  Attributes2.read = read;
  function get(attrs, name) {
    for (let i = 0; i < attrs.length; i += 2)
      if (attrs[i] == name)
        return attrs[i + 1];
    return null;
  }
  Attributes2.get = get;
  return Attributes2;
})({});
class NodeShape {
  atom;
  create;
  constructor(atom, create) {
    this.atom = atom;
    this.create = create;
  }
  static from(name, leaf, spec) {
    let atom = spec.atom, create;
    if ("element" in spec) {
      if (atom == null)
        atom = leaf;
      let { element, attributes } = spec;
      if (typeof attributes == "function") {
        create = (param) => Elt.create(element, Attributes.read(attributes(param)), atom ? Elt.empty : Elt.hole);
      } else {
        let elt = Elt.create(element, attributes ? Attributes.read(attributes) : Attributes.none, atom ? Elt.empty : Elt.hole);
        create = () => elt;
      }
    } else {
      if (leaf)
        atom = true;
      let { structure } = spec;
      if (typeof structure == "function") {
        if (atom == null)
          throw new Error(`Dynamic structure for tag ${name} must define an \`atom\` field`);
        create = structure;
      } else {
        if (atom == null)
          atom = !structure.hasContent;
        else if (atom != !structure.hasContent)
          throw new Error(`Disagreement between \`atom\` field and structure for tag ${name}`);
        create = () => structure;
      }
    }
    if (atom == false && leaf)
      throw new Error(`Leaf tag ${name}'s shape must be atomic`);
    return new NodeShape(atom, create);
  }
}
const none$3 = [];
function compareDeep(a, b) {
  if (a === b)
    return true;
  if (!a || !b || typeof a != "object" || typeof b != "object")
    return false;
  let array = Array.isArray(a);
  if (Array.isArray(b) != array)
    return false;
  if (array) {
    if (a.length != b.length)
      return false;
    for (let i = 0; i < a.length; i++)
      if (!compareDeep(a[i], b[i]))
        return false;
  } else {
    for (let p in a)
      if (!(p in b) || !compareDeep(a[p], b[p]))
        return false;
    for (let p in b)
      if (!(p in a))
        return false;
  }
  return true;
}
function eqArray$1(a, b) {
  if (a == b)
    return true;
  if (a.length != b.length)
    return false;
  for (let i = 0; i < a.length; i++)
    if (!a[i].eq(b[i]))
      return false;
  return true;
}
function validate(validator, value) {
  if (typeof validator == "string") {
    let types2 = validator.split("|");
    let name = value === null ? "null" : typeof value;
    if (types2.indexOf(name) < 0)
      throw new RangeError(`Expected value of type ${validator} got ${name}`);
  } else if (validator) {
    validator(value);
  }
  return value;
}
function remove(arr, index) {
  return arr.length == 1 ? none$3 : arr.filter((_, i) => i != index);
}
function addSet(a, b, compare) {
  let result = [];
  for (let i = 0, j = 0; ; ) {
    if (i == a.length) {
      if (j == b.length)
        return result;
      result.push(b[j++]);
    } else if (j == b.length) {
      result.push(a[i++]);
    } else {
      let cmp = compare(a[i], b[j]);
      if (cmp == 0) {
        result.push(a[i++]);
        j++;
      } else if (cmp < 0)
        result.push(a[i++]);
      else
        result.push(b[j++]);
    }
  }
}
function subtractSet(a, b, compare) {
  let result = [];
  for (let i = 0, j = 0; ; ) {
    if (i == a.length)
      return result;
    if (j == b.length) {
      result.push(a[i++]);
    } else {
      let cmp = compare(a[i], b[j]);
      if (cmp == 0) {
        i++;
        j++;
      } else if (cmp < 0)
        result.push(a[i++]);
      else
        j++;
    }
  }
}
class Mark {
  type;
  value;
  constructor(type, value) {
    this.type = type;
    this.value = value;
  }
  static create(type, value) {
    return new Mark(type, value);
  }
  eq(other) {
    return this.type == other.type && compareDeep(this.value, other.value);
  }
  get name() {
    return this.type.name;
  }
  get rank() {
    return this.type.rank;
  }
  get spanning() {
    return this.type.spanning;
  }
  toString() {
    return this.value == null ? this.name : `${this.name}=${JSON.stringify(this.value)}`;
  }
  static define(name, spec) {
    return Mark.Type.define(name, spec, true).default;
  }
  addToSet(set) {
    let placed = null, copy2 = [];
    for (let i = 0; i < set.length; i++) {
      let other = set[i];
      if (this.eq(other))
        return set;
      if (other.type != this.type) {
        if (!placed && this.type.compareRank(other.type) < 0)
          copy2.push(placed = this);
        copy2.push(other);
      } else if (this.type.set) {
        copy2.push(placed = new Mark(this.type, addSet(other.value, this.value, this.type.set)));
      }
    }
    if (!placed)
      copy2.push(this);
    return copy2;
  }
  removeFromSet(set) {
    let type = this.type;
    for (var i = 0; i < set.length; i++)
      if (set[i].type == type) {
        let val = set[i], newSet;
        if (type.set) {
          let rest = subtractSet(val.value, this.value, type.set);
          if (!rest.length) {
            newSet = remove(set, i);
          } else {
            newSet = set.slice();
            newSet[i] = new Mark(type, rest);
          }
        } else if (!val.eq(this)) {
          continue;
        } else {
          newSet = remove(set, i);
        }
        return newSet;
      }
    return set;
  }
  isInSet(set) {
    for (let v of set)
      if (v.eq(this))
        return v;
    return null;
  }
  static sameSet(a, b) {
    return eqArray$1(a, b);
  }
  static none = none$3;
}
Mark = /* @__PURE__ */ (function(Mark2) {
  class Type {
    name;
    rank;
    set;
    default;
    inclusive;
    element = null;
    attribute = null;
    spanning;
    spec;
    constructor(name, spec, isFlag) {
      this.name = name;
      this.spec = spec;
      this.rank = Math.max(0, Math.min(spec.rank ?? 100, 100));
      this.set = spec.set ? spec.set.compare : null;
      this.default = isFlag || "defaultParam" in spec ? Mark2.create(this, isFlag ? null : spec.defaultParam) : null;
      this.inclusive = spec.inclusive !== false;
      if ("element" in spec.shape)
        this.element = new ElementShape(spec.shape);
      else
        this.attribute = new AttributeShape(spec.shape, this);
      this.spanning = this.element ? spec.spanning !== false : !!spec.spanning;
    }
    of(value) {
      return Mark2.create(this, value);
    }
    compareRank(other) {
      return this.rank - other.rank || (other.name < this.name ? 1 : -1);
    }
    removeFromSet(set) {
      for (var i = 0; i < set.length; i++)
        if (set[i].type == this)
          return remove(set, i);
      return set;
    }
    isInSet(set) {
      for (let v of set)
        if (v.type == this)
          return v;
      return null;
    }
    get isElement() {
      return !!this.element;
    }
    static define(name, spec, isFlag = false) {
      return new Mark2.Type(name, spec, isFlag);
    }
  }
  Mark2.Type = Type;
  return Mark2;
})(Mark);
class ElementShape {
  name;
  attrs;
  constructor(spec) {
    this.name = spec.element;
    const { attributes } = spec;
    if (typeof attributes == "function") {
      this.attrs = (value) => Attributes.read(attributes(value));
    } else {
      let attrs = attributes ? Attributes.read(attributes) : Attributes.none;
      this.attrs = () => attrs;
    }
  }
}
class AttributeShape {
  get;
  target;
  constructor(spec, type) {
    if ("attribute" in spec) {
      const { value, attribute } = spec, style = /^style\//.test(attribute) ? attribute.slice(6) + ": " : null;
      if (value === 0) {
        if (type.default)
          throw new SchemaError("Attribute shapes for parameter-less marks cannot use 0 as value");
        if (style)
          this.get = (param) => ["style", style + param];
        else
          this.get = (param) => [attribute, String(param)];
      } else if (typeof value == "function") {
        if (style)
          this.get = (param) => {
            let val = value(param);
            return val == null ? Attributes.none : ["style", style + val];
          };
        else
          this.get = (param) => {
            let val = value(param);
            return val == null ? Attributes.none : [attribute, val];
          };
      } else {
        let attrs = style ? ["style", style + value] : [attribute, value];
        this.get = () => attrs;
      }
    } else {
      const { attributes } = spec;
      if (typeof attributes == "function") {
        this.get = (param) => Attributes.read(attributes(param));
      } else {
        let attrs = Attributes.read(attributes);
        this.get = () => attrs;
      }
    }
    this.target = spec.preferTarget ? Elt.Selector.parse(spec.preferTarget) : null;
  }
}
class Pos {
  parent;
  pos;
  index;
  inText;
  constructor(parent, pos, index, inText) {
    this.parent = parent;
    this.pos = pos;
    this.index = index;
    this.inText = inText;
  }
  static create(parent, pos, index, inText) {
    return new Pos(parent, pos, index, inText);
  }
  matchingParent(pred) {
    for (let { parent } = this; ; ) {
      if (pred(parent.node))
        return parent;
      if (!parent.parent)
        return null;
      ({ parent } = parent);
    }
  }
  advance(distance, walk) {
    return distance ? advancePos(distance, this.parent, this.pos, this.index, this.inText, walk) : this;
  }
  walk(distance, walk) {
    return distance ? advancePos(distance, this.parent, this.pos, this.index, this.inText, walk, true) : this;
  }
  get nodeAfter() {
    if (this.index == this.parent.content.length)
      return null;
    let node = this.parent.content[this.index];
    return this.inText ? node.sliceText(this.inText) : node;
  }
  get nodeBefore() {
    if (this.inText)
      return this.parent.content[this.index].sliceText(0, this.inText);
    return this.index ? this.parent.content[this.index - 1] : null;
  }
  get textblockParent() {
    for (let p = this.parent; ; p = p.parent) {
      if (!p || !p.node.inlineContent)
        return null;
      if (p.node.isTextblock)
        return p;
    }
  }
  get depth() {
    return this.parent.depth;
  }
  parentAt(depth2) {
    let d = this.depth;
    if (depth2 > d)
      throw new RangeError("Asking for parent deeper than position depth");
    for (let p = this.parent; ; p = p.parent)
      if (d-- == depth2)
        return p;
  }
  isAtStart(parent) {
    if (this.inText)
      return false;
    for (let p = this.parent, index = this.index; ; index = p.index, p = p.parent) {
      if (!p || index)
        return false;
      if (p.pos == parent.pos)
        return true;
    }
  }
  isAtEnd(parent) {
    if (this.inText)
      return false;
    for (let p = this.parent, index = this.index; ; index = p.index + 1, p = p.parent) {
      if (!p || index < p.content.length)
        return false;
      if (p.pos == parent.pos)
        return true;
    }
  }
  get doc() {
    return this.parent.doc;
  }
  marks(across) {
    if (across && across.pos == this.pos)
      across = void 0;
    if (this.inText && !across)
      return this.parent.content[this.index].tag.marks;
    let [from, to] = !across ? [this, this] : across.pos > this.pos ? [this, across] : [across, this];
    if (!from.parent.node.inlineContent || !to.parent.node.inlineContent)
      return Mark.none;
    let before = across ? from.nodeAfter : from.nodeBefore, after = to.nodeAfter;
    let [main, sec] = before ? [before.tag.marks, after ? after.tag.marks : none$3] : [after ? after.tag.marks : none$3, none$3];
    return main.filter((p) => p.spanning && (p.type.inclusive || p.isInSet(sec)));
  }
  static resolve(doc2, pos) {
    if (pos < 0 || pos > doc2.length)
      throw new RangeError(`Resolving invalid position ${pos}`);
    let { top: top2, cache: cache2 } = cacheFor(doc2), nearest, nearestDist = 0, result;
    if (pos == 0)
      return Pos.create(top2, 0, 0, 0);
    for (let elt of cache2) {
      if (elt.pos == pos)
        return elt;
      let dist2 = Math.abs(elt.pos - pos);
      if (!nearest || dist2 < nearestDist) {
        nearest = elt;
        nearestDist = dist2;
      }
    }
    if (nearest) {
      let { parent } = nearest;
      while (parent.start > pos || parent.end < pos)
        parent = parent.parent;
      result = advancePos(pos - parent.start, parent, parent.start, 0, 0);
    } else {
      result = advancePos(pos, top2, 0, 0, 0);
    }
    return cache2[cache2.length < cacheSize ? cache2.length : cachePos = (cachePos + 1) % cacheSize] = result;
  }
  static resolveNode(doc2, pos) {
    let base = this.resolve(doc2, pos);
    if (base.inText)
      return null;
    let after = base.nodeAfter;
    return !after || after.isText ? null : after.isLeaf ? Pos.Node.create(base.parent, after, pos, base.index) : Pos.Plot.create(base.parent, after, pos, base.index);
  }
}
Pos = /* @__PURE__ */ (function(Pos2) {
  class Node2 {
    parent;
    node;
    pos;
    index;
    constructor(parent, node, pos, index) {
      this.parent = parent;
      this.node = node;
      this.pos = pos;
      this.index = index;
    }
    static create(parent, node, pos, index) {
      return new Node2(parent, node, pos, index);
    }
    get before() {
      if (this.pos < 0)
        throw new RangeError("Accessing `before` on the top level node");
      return this.pos;
    }
    get after() {
      if (this.pos < 0)
        throw new RangeError("Accessing `after` on the top level node");
      return this.pos + this.node.length;
    }
    get posBefore() {
      return Pos2.create(this.parent, this.before, this.index, 0);
    }
    get posAfter() {
      return Pos2.create(this.parent, this.after, this.index + 1, 0);
    }
    get depth() {
      let d = 0;
      for (let n = this; n.parent; n = n.parent)
        d++;
      return d;
    }
    nthParent(n) {
      let { parent } = this;
      for (let i = 0; i < n && parent; i++)
        parent = parent.parent;
      return parent;
    }
    get doc() {
      let n = this;
      while (n.parent)
        n = n.parent;
      if (!n.node.isDoc)
        throw new Error("Outer parent not a document");
      return n.node;
    }
    get isFirst() {
      return !this.parent || this.index == 0;
    }
    get isLast() {
      return !this.parent || this.index == this.parent.content.length - 1;
    }
    get nextSibling() {
      return this.isLast ? null : this.parent.content[this.index + 1];
    }
    get previousSibling() {
      return this.isFirst ? null : this.parent.content[this.index - 1];
    }
    get tag() {
      return this.node.tag;
    }
    get type() {
      return this.node.type;
    }
  }
  Pos2.Node = Node2;
  class Plot2 extends Pos2.Node {
    constructor(parent, node, pos, index) {
      super(parent, node, pos, index);
    }
    static create(parent, node, pos, index) {
      return new Plot2(parent, node, pos, index);
    }
    get start() {
      return this.pos + 1;
    }
    get end() {
      return this.pos + 1 + this.node.contentLength;
    }
    get posAtStart() {
      return Pos2.create(this, this.start, 0, 0);
    }
    get posAtEnd() {
      return Pos2.create(this, this.end, this.node.content.length, 0);
    }
    get tag() {
      return this.node.tag;
    }
    get type() {
      return this.node.type;
    }
    get content() {
      return this.node.content;
    }
  }
  Pos2.Plot = Plot2;
  return Pos2;
})(Pos);
const posCache = /* @__PURE__ */ (() => /* @__PURE__ */ new WeakMap())(), cacheSize = 8;
let cachePos = 0;
function cacheFor(doc2) {
  let found = posCache.get(doc2);
  if (!found)
    posCache.set(doc2, found = { top: Pos.Plot.create(null, doc2, -1, 0), cache: [] });
  return found;
}
function advancePos(distance, parent, pos, index, inText, walk, full = false) {
  let target = pos + distance, { node } = parent;
  if (inText) {
    let text = node.content[index];
    let textStart = pos - inText, textEnd = textStart + text.length;
    if (walk)
      walk.skip(text.sliceText(inText, Math.min(text.length, target - textStart)), pos, parent, index);
    if (target < textEnd)
      return Pos.create(parent, target, index, target - textStart);
    pos = textEnd;
    index++;
  }
  while (pos < target) {
    if (index == node.content.length) {
      if (!parent.parent)
        throw new Error("Moving past end of document");
      if (walk)
        walk.leavePlot(node.tag, pos, parent.parent, parent.index);
      ({ index, parent } = parent);
      node = parent.node;
      index++;
      pos++;
    } else {
      let next = node.content[index], end = pos + next.length;
      if (next.isLeaf) {
        if (next.isText && target < end) {
          if (walk)
            walk.skip(next.sliceText(0, target - pos), pos, parent, index);
          return Pos.create(parent, target, index, target - pos);
        } else {
          if (walk)
            walk.skip(next, pos, parent, index);
          pos = end;
          index++;
        }
      } else {
        let enter2 = full || target < end;
        if (walk) {
          if (!enter2)
            walk.skip(next, pos, parent, index);
          else if (walk.enterPlot(next, pos, parent, index) === false)
            enter2 = false;
        }
        if (enter2) {
          parent = Pos.Plot.create(parent, next, pos, index);
          pos++;
          node = next;
          index = 0;
        } else {
          pos = end;
          index++;
        }
      }
    }
  }
  return Pos.create(parent, pos, index, 0);
}
class BaseType {
  name;
  flags;
  shape;
  roles = /* @__PURE__ */ new Set();
  constructor(name, flags, spec, shape) {
    this.name = name;
    this.flags = flags;
    this.shape = shape;
    if (spec.role instanceof Node.Role)
      this.roles.add(spec.role);
    else if (spec.role)
      for (let role of spec.role)
        this.roles.add(role);
    if (this.shape.atom)
      this.flags |= 4;
  }
  hasRole(role) {
    return this.roles.has(role);
  }
  get isInline() {
    return (this.flags & 1) > 0;
  }
  get isBlock() {
    return (this.flags & 1) == 0;
  }
  get isAtom() {
    return (this.flags & 4) > 0;
  }
  get isSelectable() {
    return (this.flags & 32) > 0;
  }
  toString() {
    return this.name;
  }
}
class BaseTag {
  param;
  marks;
  constructor(param, marks) {
    this.param = param;
    this.marks = marks;
  }
  mark(mark) {
    for (let v of this.marks)
      if (v.type == mark)
        return v.value;
    return void 0;
  }
  get name() {
    return this.type.name;
  }
  get isText() {
    return this.type == Leaf.Text;
  }
  is(type) {
    return this.type == type;
  }
  toJSON() {
    let result = { type: this.name };
    if (this != this.type.default)
      result.param = this.param;
    if (this.marks.length) {
      result.marks = /* @__PURE__ */ Object.create(null);
      for (let { name, value } of this.marks)
        result.marks[name] = value;
    }
    return result;
  }
}
const Node = /* @__PURE__ */ (function(Node2) {
  (function(Type) {
    function get(ref) {
      return ref instanceof BaseType ? ref : ref.type;
    }
    Type.get = get;
  })(Node2.Type || (Node2.Type = {}));
  class Group {
    parent;
    name;
    constructor(parent, name) {
      this.parent = parent;
      this.name = name;
    }
    static define(spec = {}) {
      return new Group(spec.parent, spec.name || null);
    }
    static All = Group.define({ name: "All" });
    static Inline = Group.define({ name: "Inline" });
    static Block = Group.define({ name: "Block" });
    static Leaf = Group.define({ name: "Leaf" });
    static Plot = Group.define({ name: "Plot" });
    static Textblock = Group.define({ name: "Textblock" });
    static Content = Group.define({ name: "Content" });
    static TableCell = Group.define({ name: "TableCell" });
    static ListItem = Group.define({ name: "ListItem" });
    static builtin = [Group.All, Group.Inline, Group.Block, Group.Leaf, Group.Plot, Group.Textblock];
    toString() {
      return "Node.Group" + (this.name ? ":" + this.name : "");
    }
  }
  Node2.Group = Group;
  function queryToString(q) {
    if ("and" in q)
      return `and(${q.and.map(queryToString)})`;
    if (Array.isArray(q))
      return `or(q.map(queryToString))`;
    return String(q);
  }
  Node2.queryToString = queryToString;
  class Role {
    name;
    constructor(name) {
      this.name = name;
    }
    static define(name) {
      return new Role(name || null);
    }
    static Code = Role.define("Code");
    static List = Role.define("List");
    static LineBreak = Role.define("LineBreak");
    toString() {
      return "Node.Role" + (this.name ? ":" + this.name : "");
    }
  }
  Node2.Role = Role;
  return Node2;
})({});
class Leaf extends BaseTag {
  type;
  constructor(type, param, marks) {
    super(param, marks);
    this.type = type;
  }
  static new(type, param, marks) {
    return new Leaf(type, param, marks);
  }
  get tag() {
    return this;
  }
  eq(other) {
    return this == other || other.isLeaf && this.type == other.type && compareDeep(this.param, other.param) && Mark.sameSet(this.marks, other.marks);
  }
  static define(name, spec) {
    return Leaf.Type.new(name, flagsFor(spec) | 16, spec).default;
  }
  withMarks(marks) {
    return Mark.sameSet(this.marks, marks) ? this : this.type.of(this.param, marks);
  }
  get tokenType() {
    return Token.Type.Node;
  }
  get isLeaf() {
    return true;
  }
  get isPlot() {
    return false;
  }
  get isInline() {
    return this.type.isInline;
  }
  get isBlock() {
    return this.type.isBlock;
  }
  get length() {
    return this.is(Leaf.Text) ? this.param.length : 1;
  }
  pushTo(nodes) {
    if (this.is(Leaf.Text)) {
      let prevI = nodes.length - 1, prev = prevI >= 0 ? nodes[prevI] : null;
      if (prev && prev.is(Leaf.Text) && Mark.sameSet(prev.marks, this.marks)) {
        nodes[prevI] = Leaf.text(prev.param + this.param, this.marks);
        return;
      }
    }
    nodes.push(this);
  }
  sliceInner(from, to) {
    return from == to ? Slice.empty.content : [this.is(Leaf.Text) ? this.sliceText(from, to) : this];
  }
  sliceText(from, to) {
    if (!this.is(Leaf.Text))
      throw new Error("Calling sliceText on a non-text node");
    if (to == null)
      to = this.param.length;
    if (!from && to == this.param.length)
      return this;
    return Leaf.Text.of(this.param.slice(Math.max(from, 0), Math.max(0, to)), this.marks);
  }
  static text(text, marks = Mark.none) {
    if (!text)
      throw new Error("Cannot create empty text nodes");
    return Leaf.Text.of(text, marks);
  }
  toString() {
    return (this.is(Leaf.Text) ? JSON.stringify(this.param) : this.name) + markString(this.marks);
  }
}
Leaf = /* @__PURE__ */ (function(Leaf2) {
  class Type extends BaseType {
    default;
    spec;
    constructor(name, flags, spec) {
      super(name, flags, spec, NodeShape.from(name, true, spec.shape));
      this.spec = spec;
      this.default = "defaultParam" in spec ? Leaf2.new(this, spec.defaultParam, none$3) : flags & 16 ? Leaf2.new(this, null, none$3) : null;
    }
    static new(name, flags, spec) {
      return new Type(name, flags, spec);
    }
    static define(name, spec) {
      return new Leaf2.Type(name, flagsFor(spec), spec);
    }
    of(param, marks = Mark.none) {
      if (!marks.length && this.default && compareDeep(this.default.param, param))
        return this.default;
      return Leaf2.new(this, param, marks);
    }
    get isLeaf() {
      return true;
    }
    get isPlot() {
      return false;
    }
  }
  Leaf2.Type = Type;
  Leaf2.Text = Leaf2.Type.new("Text", 1, {
    shape: { element: "" }
  });
  return Leaf2;
})(Leaf);
class Plot {
  tag;
  content;
  constructor(tag, content) {
    this.tag = tag;
    this.content = content;
    this.tag = tag;
    this.contentLength = content.reduce((s, c) => s + c.length, 0);
  }
  contentLength;
  static create(tag, content) {
    return new Plot(tag, content);
  }
  get name() {
    return this.tag.name;
  }
  get type() {
    return this.tag.type;
  }
  get marks() {
    return this.tag.marks;
  }
  get length() {
    return 2 + this.contentLength;
  }
  eq(other) {
    return this == other || other instanceof Plot && this.tag.eq(other.tag) && this.contentEq(other);
  }
  contentEq(other) {
    return eqArray$1(this.content, other.content);
  }
  sliceInner(from, to) {
    if (from == to)
      return Slice.empty.content;
    let content = [];
    this.slicePlot(content, from, to);
    return content;
  }
  slicePlot(out, from, to) {
    if (from <= 0) {
      if (to >= this.length) {
        out.push(this);
        return;
      }
      out.push(this.tag);
    }
    sliceContent(out, this.content, from - 1, to - 1);
    if (to >= this.length)
      out.push(Plot.End);
  }
  is(type) {
    return false;
  }
  get isText() {
    return false;
  }
  get inlineContent() {
    return this.type.inlineContent;
  }
  get isTextblock() {
    return this.type.isTextblock;
  }
  get isLeaf() {
    return false;
  }
  get isPlot() {
    return true;
  }
  get isInline() {
    return this.type.isInline;
  }
  get isBlock() {
    return this.type.isBlock;
  }
  get isDoc() {
    return this.type.isDoc;
  }
  get firstChild() {
    return this.content.length ? this.content[0] : null;
  }
  get lastChild() {
    let last = this.content.length - 1;
    return last < 0 ? null : this.content[last];
  }
  iterate(a, b, c) {
    let [from, to, f] = typeof a == "number" ? [a, b, c] : [0, this.length, a];
    if (this.isDoc || f(this, 0, null, 0) !== false) {
      if (to < from)
        this.iterBack(this.contentLength, to, from, f);
      else
        this.iterInner(0, from, to, f);
    }
  }
  nodeAt(pos) {
    for (let node of this.content) {
      if (pos == 0)
        return node.isText ? null : node;
      if (pos < node.length)
        return node.isLeaf ? null : node.nodeAt(pos - 1);
      pos -= node.length;
    }
    return null;
  }
  plotAt(pos) {
    let node = this.nodeAt(pos);
    return node instanceof Plot ? node : null;
  }
  textContent(options = {}) {
    let { from = 0, to = this.length, blockSeparator = "\n", leafText } = options;
    let out = new TextOutput(blockSeparator, leafText == null ? void 0 : typeof leafText == "string" ? () => leafText : leafText);
    this.iterate(from, to, (node, pos) => {
      return !out.serialize(node.is(Leaf.Text) ? node.sliceText(Math.max(0, from - pos), Math.min(node.length, to - pos)) : node);
    });
    return out.text;
  }
  iterInner(contentStart, from, to, f) {
    for (let pos = contentStart, i = 0; i < this.content.length; i++) {
      if (pos >= to)
        break;
      let node = this.content[i], start = pos;
      pos += node.length;
      if (pos > from && f(node, start, this, i) !== false && node.isPlot)
        node.iterInner(start + 1, from, to, f);
    }
  }
  iterBack(contentEnd, from, to, f) {
    for (let pos = contentEnd, i = this.content.length - 1; i >= 0; i--) {
      if (pos <= from)
        break;
      let node = this.content[i], end = pos;
      pos -= node.length;
      if (pos < to && f(node, pos, this, i) !== false && node.isPlot)
        node.iterBack(end - 1, from, to, f);
    }
  }
  toString() {
    return this.name + markString(this.tag.marks) + "(" + this.content.join() + ")";
  }
  toJSON() {
    let result = this.tag.toJSON();
    result.content = this.content.map((c) => c.toJSON());
    return result;
  }
  mark(mark) {
    return this.tag.mark(mark);
  }
  pushTo(nodes) {
    nodes.push(this);
  }
  withMarks(marks) {
    return Mark.sameSet(this.tag.marks, marks) ? this : this.tag.withMarks(marks).create(this.content);
  }
  get tokenType() {
    return Token.Type.Node;
  }
  static define(name, spec) {
    return Plot.Type.new(name, flagsFor(spec) | 16, spec).default;
  }
  static defineDoc(spec) {
    if (!spec.inlineContent && !spec.blockContent)
      throw new SchemaError("Doc nodes must allow content");
    let flags = 16 | 8 | 16;
    if (spec.inlineContent)
      flags |= 2;
    if (spec.inlineContent || spec.canBeEmpty)
      flags |= 64;
    return Plot.Type.new("Doc", flags, {
      ...spec,
      shape: { element: "" }
    });
  }
}
Plot = /* @__PURE__ */ (function(Plot2) {
  Plot2.End = Token.End;
  class Tag extends BaseTag {
    type;
    constructor(type, param, marks) {
      super(param, marks);
      this.type = type;
      if (this.type.isDoc && marks.length)
        throw new Error("Document nodes cannot have marks");
    }
    static new(type, param, marks) {
      return new Tag(type, param, marks);
    }
    eq(other) {
      return this == other || other instanceof Plot2.Tag && this.type == other.type && compareDeep(this.param, other.param) && Mark.sameSet(this.marks, other.marks);
    }
    create(content) {
      if (this.isDoc)
        throw new Error("Document nodes must be created with schema.doc()");
      return Plot2.create(this, content ? joinText(content) : none$3);
    }
    withMarks(marks) {
      return Mark.sameSet(this.marks, marks) ? this : this.type.of(this.param, marks);
    }
    split(atEnd) {
      return this.marks.length ? this.withMarks(this.marks.filter((p) => {
        let { keepOnSplit } = p.type.spec;
        return !(keepOnSplit === false || typeof keepOnSplit == "function" && !keepOnSplit(this, atEnd));
      })) : this;
    }
    get tokenType() {
      return Token.Type.Open;
    }
    get inlineContent() {
      return this.type.inlineContent;
    }
    get isTextblock() {
      return this.type.isTextblock;
    }
    get isLeaf() {
      return false;
    }
    get isPlot() {
      return true;
    }
    get isDoc() {
      return this.type.isDoc;
    }
    toString() {
      return this.type.name + markString(this.marks);
    }
  }
  Plot2.Tag = Tag;
  class Type extends BaseType {
    default;
    isolating;
    defining;
    neutral;
    preserveWhitespace;
    orientation;
    spec;
    constructor(name, flags, spec) {
      super(name, flags, spec, NodeShape.from(name, false, spec.shape));
      this.spec = spec;
      if (!spec.inlineContent && !spec.blockContent)
        throw new SchemaError("Plot definitions must specify either inlineContent or blockContent");
      this.isolating = !!spec.isolating;
      this.defining = !!spec.defining;
      this.neutral = spec.neutral ?? !this.defining;
      this.preserveWhitespace = spec.preserveWhitespace ?? !!this.hasRole(Node.Role.Code);
      this.orientation = flags & 2 ? "row" : spec.orientation || "column";
      this.default = "defaultParam" in spec ? Plot2.Tag.new(this, spec.defaultParam, none$3) : flags & 16 ? Plot2.Tag.new(this, null, none$3) : null;
      if (!this.shape.atom && this.isInline && !this.inlineContent)
        throw new SchemaError("Inline tags with block content must be marked as atoms");
    }
    static new(name, flags, spec) {
      return new Type(name, flags, spec);
    }
    static define(name, spec) {
      return new Plot2.Type(name, flagsFor(spec), spec);
    }
    of(param, marks = Mark.none) {
      if (!marks.length && this.default && compareDeep(this.default.param, param))
        return this.default;
      return Plot2.Tag.new(this, param, marks);
    }
    get inlineContent() {
      return (this.flags & 2) > 0;
    }
    get isTextblock() {
      return this.isBlock && this.inlineContent;
    }
    get isDoc() {
      return (this.flags & 8) > 0;
    }
    get isLeaf() {
      return false;
    }
    get isPlot() {
      return true;
    }
    get canBeEmpty() {
      return (this.flags & 64) > 0;
    }
  }
  Plot2.Type = Type;
  let validate2 = true;
  class Doc2 extends Plot2 {
    schema;
    constructor(schema, children) {
      super(schema.docTag, children);
      this.schema = schema;
      if (validate2)
        schema.validate(this);
    }
    static new(schema, children) {
      return new Doc2(schema, children);
    }
    get length() {
      return this.contentLength;
    }
    slicePlot(content, from, to) {
      sliceContent(content, this.content, from, to);
    }
    resolve(pos) {
      return Pos.resolve(this, pos);
    }
    resolveNode(pos) {
      return Pos.resolveNode(this, pos);
    }
    resolvePlot(pos) {
      let r = this.resolveNode(pos);
      return r instanceof Pos.Plot ? r : null;
    }
    contextAt(pos, maxDepth) {
      for (let { parent } = this.resolve(pos), context = []; ; ) {
        if (!parent.parent || maxDepth != null && context.length == maxDepth)
          return context;
        context.push(parent.tag);
        parent = parent.parent;
      }
    }
    slice(from, to = this.length) {
      return this.sliceInner(from, to);
    }
    static noValidate(f) {
      let prev = validate2;
      validate2 = false;
      try {
        return f();
      } finally {
        validate2 = prev;
      }
    }
  }
  Plot2.Doc = Doc2;
  return Plot2;
})(Plot);
function flagsFor(spec) {
  let flags = spec.inline ? 1 : 0;
  if (spec.inlineContent && spec.blockContent)
    throw new SchemaError("A tag cannot have both block and inline content");
  if (spec.inlineContent)
    flags |= 2;
  if (spec.inlineContent || spec.canBeEmpty)
    flags |= 64;
  if (spec.selectable)
    flags |= 32;
  return flags;
}
function markString(marks) {
  let values = [];
  for (let mark of marks) {
    if (mark.type.default == mark)
      values.push(mark.type.name);
    else
      values.push(`${mark.type.name}=${mark.value}`);
  }
  return values.length ? `[${values.join()}]` : "";
}
function sliceContent(out, content, from, to) {
  let off = 0;
  for (let child of content) {
    if (off >= to)
      break;
    let start = off;
    off += child.length;
    if (off <= from)
      continue;
    if (child.isPlot) {
      child.slicePlot(out, from - start, to - start);
    } else if (child.isText) {
      out.push(child.sliceText(from - start, to - start));
    } else {
      out.push(child);
    }
  }
}
function joinText(nodes) {
  if (!nodes.length || nodes[0].isBlock)
    return nodes;
  let joined;
  for (let i = 0, last = null; i < nodes.length; i++) {
    let node = nodes[i];
    if (node.is(Leaf.Text)) {
      if (last && Mark.sameSet(last.marks, node.marks)) {
        if (!joined)
          joined = nodes.slice(0, i);
        last = joined[joined.length - 1] = Leaf.text(last.param + node.param, node.marks);
        continue;
      } else {
        last = node;
      }
    } else {
      last = null;
    }
    if (joined)
      joined.push(node);
  }
  return joined || nodes;
}
class Schema {
  elements;
  nodes;
  marks;
  plotContent;
  markTarget;
  nodeGroup;
  docTag;
  lineBreak;
  nodesByName = /* @__PURE__ */ Object.create(null);
  marksByName = /* @__PURE__ */ Object.create(null);
  wrappingCache = /* @__PURE__ */ Object.create(null);
  validated = /* @__PURE__ */ new WeakSet();
  constructor(elements, nodes, marks, plotContent, markTarget, nodeGroup, docTag, lineBreak2) {
    this.elements = elements;
    this.nodes = nodes;
    this.marks = marks;
    this.plotContent = plotContent;
    this.markTarget = markTarget;
    this.nodeGroup = nodeGroup;
    this.docTag = docTag;
    this.lineBreak = lineBreak2;
    for (let tag of nodes)
      this.nodesByName[tag.name] = tag;
    for (let mark of marks)
      this.marksByName[mark.name] = mark;
  }
  doc(children) {
    return Plot.Doc.new(this, children);
  }
  validate(node) {
    if (this.validated.has(node))
      return;
    if (node.isLeaf) {
      this.validateTag(node);
    } else {
      this.validateTag(node.tag);
      if (!node.type.canBeEmpty && node.content.length == 0)
        throw new ValidationError(`Node ${node.name} with block content may not be empty`);
      for (let ch of node.content) {
        if (!this.canContain(node.type, ch.type) || node.inlineContent != ch.isInline)
          throw new ValidationError(`Node type ${node.name} cannot contain child ${ch.name}`);
        this.validate(ch);
      }
    }
    this.validated.add(node);
  }
  validateTag(tag) {
    if (this.nodesByName[tag.name] != tag.type)
      throw new ValidationError(`Tag type ${tag.name} not in schema`);
    for (let mark of tag.marks)
      this.validateMark(mark, tag.type);
  }
  validateMark(mark, node) {
    if (this.marksByName[mark.name] != mark.type)
      throw new ValidationError(`Mark type ${mark.name} not in schema`);
    if (!this.markAllowed(mark.type, node))
      throw new ValidationError(`Mark type ${mark.name} cannot target node ${node.name}`);
  }
  has(elt) {
    if (elt instanceof Mark || elt instanceof BaseTag)
      elt = elt.type;
    return (elt instanceof Mark.Type ? this.marksByName : this.nodesByName)[elt.name] == elt;
  }
  matchNode(node, q) {
    if (q instanceof Node.Group) {
      let groups = this.nodeGroup.get(node);
      return groups ? groups.has(q) : false;
    }
    if (q instanceof BaseType)
      return q == node;
    if (q instanceof BaseTag)
      return q.type == node;
    if ("and" in q)
      return q.and.every((q2) => this.matchNode(node, q2));
    return q.some((q2) => this.matchNode(node, q2));
  }
  markAllowed(mark, node) {
    if (node == Leaf.Text && !mark.spanning)
      return false;
    let target = this.markTarget.get(mark);
    return target ? this.matchNode(node, target) : false;
  }
  sharesContent(a, b) {
    for (let tp of this.nodes)
      if (this.canContain(a, tp) && this.canContain(b, tp))
        return true;
    return false;
  }
  withMarksFrom(from, to) {
    if (!from.marks.length)
      return to;
    let marks = to.marks;
    for (let mark of from.marks)
      if (this.markAllowed(mark.type, to.type) && (mark.type.set || !mark.type.isInSet(marks))) {
        let { keepOnTypeChange } = mark.type.spec;
        if (keepOnTypeChange && (keepOnTypeChange === true || keepOnTypeChange(from, to)))
          marks = mark.addToSet(marks);
      }
    return to.withMarks(marks);
  }
  canContain(parent, child) {
    if (child.isPlot && child.isDoc)
      return false;
    let content = this.plotContent.get(parent);
    return content ? this.matchNode(child, content) : false;
  }
  defaultContentTag(parent) {
    for (let tag of this.nodes)
      if (tag.default && this.canContain(parent, tag))
        return tag.default;
    return null;
  }
  defaultContentPlot(parent) {
    for (let tag of this.nodes)
      if (tag.default && tag.isPlot && this.canContain(parent, tag))
        return tag.default;
    return null;
  }
  createDefault(parent) {
    let child = this.defaultContentTag(parent);
    if (!child)
      throw new Error(`No defaultable child node for ${parent.name}`);
    return this.createAndFill(child);
  }
  createAndFill(parent) {
    if (parent.isLeaf)
      return parent;
    return parent.create(parent.type.canBeEmpty ? [] : [this.createDefault(parent.type)]);
  }
  findWrapping(parent, child) {
    let key = `${parent.name}-${child.name}`, cached = this.wrappingCache[key];
    if (cached !== void 0)
      return cached;
    return this.wrappingCache[key] = this.findWrappingInner(parent, child);
  }
  findWrappingInner(parent, child) {
    let seen = /* @__PURE__ */ new Set(), work = [[]];
    for (let i = 0; i < work.length; i++) {
      let path = work[i], at = path.length ? path[path.length - 1].type : parent;
      for (let tag of this.nodes)
        if (this.canContain(at, tag)) {
          if (tag == child)
            return path;
          if (!seen.has(tag) && !tag.isLeaf && tag.default) {
            seen.add(tag);
            work.push(path.concat(tag.default));
          }
        }
    }
    return null;
  }
  getMark(name) {
    return this.marksByName[name];
  }
  getNode(name) {
    return this.nodesByName[name];
  }
  static define(spec) {
    let cached = findCachedSchema(spec);
    if (cached)
      return cached;
    let tags = [Leaf.Text], marks = [];
    let defaultI = 0;
    let tagNames = /* @__PURE__ */ new Set(), markNames = /* @__PURE__ */ new Set();
    let plotContent = /* @__PURE__ */ new Map();
    let markTarget = /* @__PURE__ */ new Map();
    let nodeGroup = /* @__PURE__ */ new Map();
    nodeGroup.set(Leaf.Text, /* @__PURE__ */ new Set([Node.Group.Inline, Node.Group.Leaf, Node.Group.All]));
    let overrides = spec.filter((e) => e instanceof Schema.Override).reverse();
    let elements = [];
    for (let e of spec) {
      let elt = normalizeElt(e);
      elements.push(elt);
      if (elt instanceof Plot.Type || elt instanceof Leaf.Type) {
        if (tags.includes(elt))
          continue;
        if (tagNames.has(elt.name))
          throw new SchemaError(`Duplicate use of tag name ${elt.name} in schema`);
        tagNames.add(elt.name);
        if (elt.isPlot) {
          let content = elt.spec.inlineContent === true ? Node.Group.Inline : elt.spec.inlineContent || elt.spec.blockContent;
          for (let o of overrides)
            if (o.type == elt && o.content)
              content = o.content(content);
          plotContent.set(elt, content);
        }
        if (elt.isPlot && elt.spec.defaultBlock)
          tags.splice(defaultI++, 0, elt);
        else
          tags.push(elt);
        let groups = /* @__PURE__ */ new Set();
        groups.add(Node.Group.All);
        groups.add(elt.isInline ? Node.Group.Inline : Node.Group.Block);
        groups.add(elt.isLeaf ? Node.Group.Leaf : Node.Group.Plot);
        if (elt.isPlot && elt.isBlock && elt.inlineContent)
          groups.add(Node.Group.Textblock);
        let given = elt.spec.group instanceof Node.Group ? [elt.spec.group] : elt.spec.group;
        for (let o of overrides)
          if (o.type == elt && o.group)
            given = o.group;
        if (given)
          for (let g of given)
            for (let cur = g; cur; cur = cur.parent) {
              if (!Node.Group.builtin.includes(cur))
                groups.add(cur);
            }
        nodeGroup.set(elt, groups);
      } else if (elt instanceof Mark.Type) {
        if (marks.includes(elt))
          continue;
        if (markNames.has(elt.name))
          throw new SchemaError(`Duplicate use of mark name ${elt.name} in schema`);
        let target = elt.spec.target || { and: [Node.Group.Inline, Node.Group.Leaf] };
        for (let o of overrides)
          if (o.type == elt && o.target)
            target = o.target(target);
        markTarget.set(elt, target);
        markNames.add(elt.name);
        marks.push(elt);
      } else if (!(elt instanceof Schema.Override)) {
        throw new SchemaError("Unexpected schema element type. You may have multiple versions of @wordgard/doc loaded");
      }
    }
    let docType = null;
    let lineBreak2 = null;
    for (let tag of tags) {
      if (tag.isLeaf) {
        if (tag.hasRole(Node.Role.LineBreak)) {
          if (tag.isBlock || !tag.default)
            throw new SchemaError("Line break tags must be inline leaves with a default param");
          if (lineBreak2)
            throw new SchemaError("Multiple line break tags provided");
          lineBreak2 = tag.default;
        }
      } else {
        if (tag.isDoc) {
          if (docType)
            throw new SchemaError("Multiple document types specified");
          docType = tag;
        }
      }
    }
    if (!docType)
      throw new SchemaError("A schema must define a document type");
    let schema = new Schema(elements, tags, marks, plotContent, markTarget, nodeGroup, docType.default, lineBreak2);
    for (let tag of tags)
      if (tag.isPlot) {
        let sawDefaultable = false;
        for (let child of tags)
          if (schema.canContain(tag, child)) {
            if (child.default)
              sawDefaultable = true;
            if (child.isInline != tag.inlineContent)
              throw new SchemaError(`Node type ${tag.name} has ${tag.inlineContent ? "block" : "inline"} content, but allows ${child.name} as a child`);
          }
        if (!tag.canBeEmpty && !sawDefaultable)
          throw new SchemaError(`Node ${tag.name} has required content, but all possible children require non-default parameters`);
      }
    schemaCache.set(spec, new WeakRef(schema));
    return schema;
  }
  nodeFromJSON(json) {
    let tag = this.tagFromJSON(json), children = none$3;
    if (tag.isLeaf)
      return tag;
    if (json.content && Array.isArray(json.content))
      children = json.content.map((c) => this.nodeFromJSON(c));
    if (tag.type.isDoc)
      return this.doc(children);
    return tag.create(children);
  }
  tagFromJSON(json) {
    if (!json || typeof json != "object" || !(json.type in this.nodesByName))
      throw new ValidationError("Invalid tag JSON");
    let type = this.nodesByName[json.type];
    let marks = json.marks ? this.marksFromJSON(json.marks) : none$3;
    let tag = "param" in json ? type.of(validate(type.spec.validate, json.param), marks) : !type.default ? null : marks.length ? type.of(type.default.param, marks) : type.default;
    if (!tag)
      throw new ValidationError(`Missing param for tag type ${type.name}`);
    return tag;
  }
  marksFromJSON(json) {
    if (!json || typeof json != "object")
      throw new ValidationError("Invalid mark JSON");
    let marks = none$3;
    for (let name in json) {
      let mark = this.marksByName[name];
      if (!mark)
        throw new ValidationError(`Unrecognized mark ${name} in JSON`);
      marks = mark.of(validate(mark.spec.validate, json[name])).addToSet(marks);
    }
    return marks;
  }
  docFromJSON(json) {
    if (!json || json.type != this.docTag.name)
      throw new ValidationError("Invalid document JSON");
    return this.nodeFromJSON(json);
  }
}
const schemaCache = /* @__PURE__ */ (() => /* @__PURE__ */ new Map())();
function findCachedSchema(spec) {
  search: for (let [elts, ref] of schemaCache) {
    let active = ref.deref();
    if (!active) {
      schemaCache.delete(elts);
    } else if (elts.length == spec.length) {
      for (let i = 0; i < spec.length; i++) {
        let a = normalizeElt(spec[i]), b = normalizeElt(elts[i]);
        if (a != b && !(a instanceof Schema.Override && b instanceof Schema.Override && a.eq(b)))
          continue search;
      }
      return active;
    }
  }
}
function normalizeElt(elt) {
  return elt instanceof Plot.Tag || elt instanceof Leaf || elt instanceof Mark ? elt.type : elt;
}
Schema = /* @__PURE__ */ (function(Schema2) {
  class Override {
    type;
    target;
    content;
    group;
    constructor(type, target, content, group) {
      this.type = type;
      this.target = target;
      this.content = content;
      this.group = group;
    }
    eq(other) {
      return this == other || this.type == other.type && this.target == other.target && this.content == other.content && this.group == other.group;
    }
    static markTarget(mark, target) {
      return new Schema2.Override(mark instanceof Mark.Type ? mark : mark.type, typeof target == "function" ? target : () => target);
    }
    static plotContent(plot, content) {
      return new Schema2.Override(plot instanceof Plot.Tag ? plot.type : plot, void 0, typeof content == "function" ? content : () => content);
    }
    static nodeGroup(node, group) {
      return new Schema2.Override(node instanceof BaseTag ? node.type : node, void 0, void 0, group instanceof Node.Group ? [group] : group);
    }
  }
  Schema2.Override = Override;
  return Schema2;
})(Schema);
class BuildContext {
  tag;
  parent;
  children = [];
  constructor(tag, parent) {
    this.tag = tag;
    this.parent = parent;
  }
}
const noTokens = /* @__PURE__ */ (() => Slice.empty.content)();
class Builder {
  stack;
  modifications = null;
  schema;
  constructor(doc2) {
    this.schema = doc2.schema;
    this.stack = new BuildContext(doc2.tag, null);
  }
  add(node) {
    if (this.modifications) {
      if (node.isPlot)
        throw new ValidationError("Invalid modification on non-leaf node");
      node = node.withMarks(applyModifications(this.modifications, node.marks, node.type));
    }
    node.pushTo(this.stack.children);
  }
  enterPlot(plot) {
    this.open(plot.tag);
  }
  leavePlot() {
    if (this.modifications)
      throw new ValidationError("Invalid modification on close token");
    if (!this.stack.parent)
      throw new ValidationError("Surplus close token after " + this.stack.children);
    let top2 = this.stack;
    this.stack = this.stack.parent;
    this.add(top2.tag.create(top2.children));
  }
  skip(node) {
    this.add(node);
  }
  open(tag) {
    if (this.modifications)
      tag = tag.withMarks(applyModifications(this.modifications, tag.marks, tag.type));
    this.stack = new BuildContext(tag, this.stack);
  }
  close() {
    this.leavePlot();
  }
  node(node) {
    this.skip(node);
  }
  finish() {
    if (this.stack.parent)
      throw new ValidationError("Invalid change");
    return this.schema.doc(this.stack.children);
  }
}
const Clear = {};
function cmpValue(a, b) {
  return a === Clear || b === Clear ? a === b : compareDeep(a, b);
}
class Modification {
  type;
  rem;
  add;
  constructor(type, rem, add) {
    this.type = type;
    this.rem = rem;
    this.add = add;
  }
  eq(other) {
    return other.type == this.type && cmpValue(this.add, other.add) && cmpValue(this.rem, other.rem);
  }
  apply(marks) {
    if (this.type.set) {
      if (this.rem.length)
        marks = this.type.of(this.rem).removeFromSet(marks);
      if (this.add.length)
        marks = this.type.of(this.add).addToSet(marks);
      return marks;
    } else {
      return this.add === Clear ? this.type.of(this.rem).removeFromSet(marks) : this.type.of(this.add).addToSet(marks);
    }
  }
  toString() {
    return ((this.type.set ? this.add.length : this.add !== Clear) ? `+${this.type.of(this.add)}` : "") + ((this.type.set ? this.rem.length : this.rem != Clear) ? `-${this.type.of(this.rem)}` : "");
  }
}
function applyModifications(modifications, marks, type) {
  return modifications.reduce((marks2, mod) => mod.apply(marks2), marks);
}
function invertModifications(mods) {
  return mods.map((mod) => new Modification(mod.type, mod.add, mod.rem));
}
function combineModifications(a, b) {
  if (!a)
    return b;
  if (!b)
    return a;
  let result = a.slice();
  for (let mod of b) {
    let match = result.findIndex((m) => m.type == mod.type);
    if (match < 0) {
      result.push(mod);
      continue;
    }
    let other = result[match], { set } = mod.type;
    if (set) {
      let plus = addSet(mod.add, other.add, set);
      let minus = addSet(mod.rem, other.rem, set);
      let shared = plus.filter((p) => minus.some((m) => set(p, m) == 0));
      if (shared.length) {
        plus = subtractSet(plus, shared, set);
        minus = subtractSet(minus, shared, set);
      }
      if (plus.length || minus.length)
        result[match] = new Modification(mod.type, minus, plus);
      else
        result.splice(match, 1);
    } else {
      if (other.rem === Clear && mod.add === Clear)
        result.splice(match, 1);
      else if (compareDeep(mod.rem, other.add))
        result[match] = new Modification(mod.type, other.rem, mod.add);
    }
  }
  return result.length ? result : null;
}
function transformModifications(mods, over, before) {
  if (!mods || !over)
    return mods;
  let result = [];
  for (let mod of mods) {
    let other = over.find((m) => m.type == mod.type), { set } = mod.type;
    if (!other || !before && mod.type.set) {
      result.push(mod);
    } else if (!before) {
      if (mod.add !== Clear || other.add === Clear)
        result.push(new Modification(mod.type, other.add, mod.add));
    } else if (set) {
      let plus = subtractSet(subtractSet(mod.add, other.add, set), other.rem, set);
      let minus = subtractSet(subtractSet(mod.rem, other.add, set), other.rem, set);
      if (plus.length || minus.length)
        result.push(new Modification(mod.type, minus, plus));
    } else if (mod.add !== Clear && other.add === Clear) {
      result.push(new Modification(mod.type, Clear, mod.add));
    }
  }
  return result.length ? result : null;
}
function applyModsToSlice(tokens, mods) {
  if (!mods)
    return tokens;
  let content = [];
  for (let tok of tokens) {
    if (tok.tokenType == Token.Type.Open) {
      content.push(tok.withMarks(applyModifications(mods, tok.marks, tok.type)));
    } else if (tok.tokenType == Token.Type.Node) {
      let node = tok.withMarks(applyModifications(mods, tok.marks, tok.type));
      if (content.length && content[content.length - 1].tokenType == Token.Type.Node)
        node.pushTo(content);
      else
        content.push(node);
    } else {
      content.push(tok);
    }
  }
  return content;
}
function modificationToJSON(m) {
  let json = { mark: m.type.name };
  if (m.type.set ? m.rem.length : m.rem !== Clear)
    json.rem = m.rem;
  if (m.type.set ? m.add.length : m.add !== Clear)
    json.add = m.add;
  return json;
}
function modificationFromJSON(schema, json) {
  let { mark } = json, type;
  if (typeof mark != "string" || !(type = schema.getMark(mark)))
    throw new ValidationError("Invalid modification JSON");
  return new Modification(type, "rem" in json ? validate(type.spec.validate, json.rem) : type.set ? none$3 : Clear, "add" in json ? validate(type.spec.validate, json.add) : type.set ? none$3 : Clear);
}
function isNatNum(value) {
  return typeof value == "number" && Math.floor(value) == value && value >= 0;
}
const applyCache = /* @__PURE__ */ (() => /* @__PURE__ */ new WeakMap())();
class ChangeSet {
  sections;
  data;
  _length = -1;
  _newLength = -1;
  constructor(sections, data) {
    this.sections = sections;
    this.data = data;
  }
  static new(sections, data) {
    return new ChangeSet(sections, data);
  }
  get length() {
    if (this._length < 0) {
      this._length = 0;
      for (let i = 0; i < this.sections.length; i += 2)
        this._length += this.sections[i];
    }
    return this._length;
  }
  get newLength() {
    if (this._newLength < 0) {
      this._newLength = 0;
      for (let i = 0; i < this.sections.length; i += 2) {
        let ins = this.sections[i + 1];
        this._newLength += ins < 0 ? this.sections[i] : ins;
      }
    }
    return this._newLength;
  }
  get empty() {
    return this.sections.length == 0 || this.sections.length == 2 && this.sections[1] == -1;
  }
  eq(other) {
    if (other.sections.length != this.sections.length)
      return false;
    for (let i = 0; i < this.sections.length; i++)
      if (this.sections[i] != other.sections[i])
        return false;
    for (let i = 0; i < this.data.length; i++) {
      let a = this.data[i], b = other.data[i];
      if (a && !(this.sections[(i << 1) + 1] < 0 ? eqArray$1(a, b) : Slice.eq(a, b)))
        return false;
    }
    return true;
  }
  apply(doc2) {
    if (this.length != doc2.length)
      throw new ValidationError(`Trying to apply change of length ${this.length} to doc of length ${doc2.length}`);
    if (this.empty)
      return doc2;
    let cached = applyCache.get(this);
    if (cached && doc2.eq(cached.a))
      return cached.b;
    let builder = new Builder(doc2);
    let cursor = doc2.resolve(0);
    for (let i = 0, iS = 0; i < this.data.length; i++) {
      let lenA = this.sections[iS++], lenB = this.sections[iS++];
      if (lenB < 0) {
        builder.modifications = this.data[i];
        cursor = cursor.advance(lenA, builder);
        builder.modifications = null;
      } else {
        cursor = cursor.advance(lenA);
        Slice.run(this.data[i], builder);
      }
    }
    if (cursor.pos != doc2.length)
      throw new ValidationError("Change doesn't cover the entire document");
    let newDoc = builder.finish();
    applyCache.set(this, { a: doc2, b: newDoc });
    return newDoc;
  }
  toJSON() {
    let result = [];
    for (let i = 0; i < this.data.length; i++) {
      let len = this.sections[i << 1], ins = this.sections[(i << 1) + 1];
      if (ins == -1)
        result.push(len);
      else if (ins == -2)
        result.push([len, this.data[i].map(modificationToJSON)]);
      else
        result.push([len, this.data[i].map((t) => t.toJSON())]);
    }
    return result;
  }
  static fromJSON(schema, json) {
    if (!Array.isArray(json))
      throw new ValidationError("Invalid ChangeSet JSON");
    let sections = [], data = [];
    for (let elt of json) {
      if (isNatNum(elt)) {
        sections.push(elt, -1);
        data.push(null);
      } else {
        if (!Array.isArray(elt) || elt.length != 2 || !isNatNum(elt[0]) || !Array.isArray(elt[1]))
          throw new ValidationError("Invalid ChangeSet JSON");
        let [len, val] = elt;
        if (val.length && typeof val[0] == "object" && "mark" in val[0]) {
          sections.push(len, -2);
          data.push(val.map((m) => modificationFromJSON(schema, m)));
        } else {
          if (!Array.isArray(val))
            throw new ValidationError("Invalid ChangeSet JSON");
          let tokens = val.map((v) => Token.fromJSON(schema, v));
          sections.push(len, sliceLen(tokens));
          data.push(tokens);
        }
      }
    }
    return new ChangeSet(sections, data);
  }
  transform(doc2, other, before = false) {
    let { set, fix } = transform(this, other, doc2, before, true);
    return fix ? set.compose(fix) : set;
  }
  compose(other) {
    let { sections, data } = compose(this.sections, other.sections, this.data, other.data);
    return new ChangeSet(sections, data);
  }
  merge(doc2, other) {
    return this.empty ? other : other.empty ? this : this.compose(other.transform(doc2, this));
  }
  invert(doc2) {
    let sections = [], data = [];
    for (let i = 0, iS = 0, pos = 0; iS < this.sections.length; iS += 2, i++) {
      let len = this.sections[iS], ins = this.sections[iS + 1];
      if (ins >= 0) {
        addSection$1(sections, data, ins, len, doc2.slice(pos, pos + len));
      } else {
        let mods = this.data[i];
        addSection$1(sections, data, len, mods ? -2 : -1, mods && invertModifications(mods));
      }
      pos += len;
    }
    return new ChangeSet(sections, data);
  }
  correct(doc2) {
    let fitter = new ChangeFitter(doc2);
    for (let i = 0, iS = 0, pos = 0; i < this.data.length; i++) {
      let len = this.sections[iS++], ins = this.sections[iS++];
      if (ins < 0)
        fitter.preserved(pos, pos += len);
      else
        fitter.replaced(this.data[i], pos, pos += len);
    }
    let fit = fitter.finish();
    return fit ? this.compose(fit) : this;
  }
  mapPos(pos, assoc = -1, track) {
    let posA = 0, posB = 0;
    for (let i = 0; i < this.sections.length; ) {
      let len = this.sections[i++], type = this.sections[i++], endA = posA + len;
      if (type < 0) {
        if (endA > pos)
          return posB + (pos - posA);
        posB += len;
      } else {
        if (track && endA >= pos && (track == "around" && posA < pos && endA > pos || track == "before" && posA < pos || track == "after" && endA > pos))
          return null;
        if (endA > pos || endA == pos && assoc < 0 && !len)
          return pos == posA || assoc < 0 ? posB : posB + type;
        posB += type;
      }
      posA = endA;
    }
    if (pos > posA)
      throw new RangeError(`Position ${pos} is out of range for changeset of length ${posA}`);
    return posB;
  }
  findInserted(pred) {
    let found = null;
    this.iterChanges((_f, _t, pos, _to, inserted) => {
      if (found != null)
        return;
      for (let tok of inserted) {
        if (tok.tokenType == Token.Type.Node) {
          if (pred(tok.tag))
            return found = pos;
          pos += tok.length;
        } else {
          if (tok.tokenType == Token.Type.Open && pred(tok))
            return found = pos;
          pos++;
        }
      }
    });
    return found;
  }
  touchesRange(from, to) {
    for (let i = 0, pos = 0; i < this.sections.length && pos <= to; ) {
      let len = this.sections[i++], ins = this.sections[i++], end = pos + len;
      if (ins >= 0 && pos <= to && end >= from)
        return pos < from && end > to ? "cover" : true;
      pos = end;
    }
    return false;
  }
  iterChanges(replaced, preserved) {
    for (let posA = 0, posB = 0, i = 0, iS = 0; i < this.data.length; ) {
      let len = this.sections[iS++], ins = this.sections[iS++], data = this.data[i++];
      if (ins < 0) {
        if (preserved)
          preserved(posA, posA + len, posB, posB + len, data);
        posA += len;
        posB += len;
      } else {
        replaced(posA, posA += len, posB, posB += ins, data);
      }
    }
  }
  iterGaps(gap, change) {
    for (let i = 0, posA = 0, posB = 0; i < this.sections.length; ) {
      let len = this.sections[i++], ins = this.sections[i++];
      if (ins < 0) {
        while (i < this.sections.length && this.sections[i + 1] < 0) {
          len += this.sections[i];
          i += 2;
        }
        gap(posA, posA + len, posB, posB + len, i == this.sections.length);
        posB += len;
      } else {
        while (i < this.sections.length && this.sections[i + 1] >= 0) {
          len += this.sections[i++];
          ins += this.sections[i++];
        }
        if (change)
          change(posA, posA + len, posB, posB + ins);
        posB += ins;
      }
      posA += len;
    }
  }
  iterChangedRanges(range) {
    for (let i = 0, posA = 0, posB = 0; i < this.sections.length; ) {
      let len = this.sections[i++], ins = this.sections[i++];
      if (ins == -1) {
        posB += len;
      } else {
        if (ins == -2)
          ins = len;
        while (i < this.sections.length && this.sections[i + 1] != -1) {
          let addLen = this.sections[i++], addIns = this.sections[i++];
          len += addLen;
          ins += addIns == -2 ? addLen : addIns;
        }
        range(posA, posA + len, posB, posB + ins);
        posB += ins;
      }
      posA += len;
    }
  }
  pad(before, after) {
    if (this.empty)
      return ChangeSet.empty(this.length + before + after);
    let sections = this.sections.slice(), data = this.data.slice();
    if (before) {
      if (sections[1] == -1) {
        sections[0] += before;
      } else {
        sections.splice(0, 0, before, -1);
        data.splice(0, 0, null);
      }
    }
    if (after) {
      if (sections[sections.length - 1] == -1) {
        sections[sections.length - 2] += after;
      } else {
        sections.push(after, -1);
        data.push(null);
      }
    }
    return new ChangeSet(sections, data);
  }
  clip(from, to) {
    let sections = [], data = [];
    for (let i = 0, pos = 0; i < this.sections.length && pos <= to; ) {
      let value = this.data[i >> 1], len = this.sections[i++], ins = this.sections[i++];
      let end = pos + len;
      if (pos >= from && end <= to) {
        addSection$1(sections, data, len, ins, value);
      } else if (end > from && pos < to) {
        if (ins >= 0)
          return null;
        addSection$1(sections, data, Math.min(end, to) - Math.max(pos, from), ins, value);
      }
      pos = end;
    }
    return new ChangeSet(sections, data);
  }
  static create(doc2, spec) {
    return createChangeSet(doc2, spec);
  }
  static empty(length) {
    return length ? new ChangeSet([length, -1], [null]) : new ChangeSet([], []);
  }
  toString() {
    let result = "";
    for (let i = 0, iS = 0, pos = 0; i < this.data.length; i++) {
      let len = this.sections[iS++], ins = this.sections[iS++], data = this.data[i];
      let text = "";
      if (ins >= 0)
        text += data;
      else if (data)
        text += `[${data}]`;
      if (text)
        result += `${result ? "," : ""}${pos}${len ? `-${pos + len}` : ""}${text}`;
      pos += len;
    }
    return result;
  }
  static composeSections(a, b) {
    return compose(a, b).sections;
  }
  static transform(doc2, a, b) {
    let { set: mA, fix } = transform(a, b, doc2, true, true);
    let mB = transform(b, a, doc2, false, false).set;
    return fix ? { a: mA.compose(fix), b: mB.compose(fix) } : { a: mA, b: mB };
  }
}
function sliceLen(tokens) {
  return tokens.reduce((l, e) => l + (e.tokenType == Token.Type.Node ? e.length : 1), 0);
}
function isArray(val) {
  return Array.isArray(val);
}
function createChangeSet(doc2, spec) {
  if (isArray(spec))
    return createPrecise(doc2, spec, false);
  if (spec instanceof ChangeSet)
    return spec;
  if ("merge" in spec) {
    let result;
    for (let input of spec.merge) {
      let set = input instanceof ChangeSet ? input : ChangeSet.create(doc2, input);
      result = result ? result.merge(doc2, set) : set;
    }
    return result || ChangeSet.empty(doc2.length);
  }
  if ("fit" in spec) {
    let { from, to, fit } = spec;
    return fitChange(doc2, from, to ?? from, fit instanceof Slice ? fit : Slice.of(fit));
  }
  if ("correct" in spec)
    return createPrecise(doc2, isArray(spec.correct) ? spec.correct : [spec.correct], true);
  return createPrecise(doc2, [spec], false);
}
function createPrecise(doc2, changes, correct) {
  let at = 0;
  for (let change of changes) {
    if (change.from < at) {
      changes = changes.slice().sort((a, b) => a.from - b.from);
      break;
    }
    at = change.to ?? change.from;
  }
  let sections = [], data = [], sectionPos = 0;
  let section = (from, to, ins, d) => {
    if (sectionPos < from)
      addSection$1(sections, data, from - sectionPos, -1, null);
    addSection$1(sections, data, to - from, ins, d);
    sectionPos = to;
  };
  let spilled = [];
  for (let change of changes) {
    let { from, to, insert, add, remove: remove2 } = change;
    if (from < sectionPos) {
      spilled.push(change);
    } else if (add || remove2) {
      if (to == null)
        to = from + 1;
      if (insert)
        throw new Error("A change cannot both change marks and replace content");
      if (add) {
        markableSections(doc2, from, to, add.type.spanning, (node, from2, to2) => {
          if (!doc2.schema.markAllowed(add.type, node.type))
            return false;
          let has = add.type.isInSet(node.tag.marks);
          if (add.type.set) {
            let plus = add.value;
            if (has) {
              plus = subtractSet(add.value, has.value, add.type.set);
              if (!plus.length)
                return false;
            }
            section(from2, to2, -2, [new Modification(add.type, none$3, plus)]);
          } else if (!has || !has.eq(add)) {
            section(from2, to2, -2, [new Modification(add.type, has ? has.value : Clear, add.value)]);
          }
          return true;
        });
        if (remove2)
          spilled.push({ from, to, remove: remove2 });
      } else if (remove2) {
        markableSections(doc2, from, to, remove2.type.spanning, (node, from2, to2) => {
          if (remove2.type.set) {
            let has = remove2.type.isInSet(node.tag.marks);
            if (!has)
              return false;
            let left = remove2.value.filter((a) => has.value.some((b) => remove2.type.set(a, b) == 0));
            if (!left.length)
              return false;
            section(from2, to2, -2, [new Modification(remove2.type, left, none$3)]);
          } else {
            let is = remove2.isInSet(node.tag.marks);
            if (!is)
              return false;
            section(from2, to2, -2, [new Modification(remove2.type, is.value, Clear)]);
          }
          return true;
        });
      }
    } else {
      if (to == null)
        to = from;
      if (from < sectionPos) {
        spilled.push(change);
      } else {
        if (!insert)
          insert = [];
        section(from, to, sliceLen(insert), insert);
      }
    }
  }
  if (sectionPos < doc2.length)
    addSection$1(sections, data, doc2.length - sectionPos, -1, null);
  let set = ChangeSet.new(sections, data);
  return spilled.length ? set.merge(doc2, createPrecise(doc2, spilled, false)) : correct ? set.correct(doc2) : set;
}
function transform(setA, setB, doc2, before, fit) {
  if (setA.length != doc2.length || setB.length != doc2.length)
    throw new ValidationError("Transforming a change that doesn't match the start document");
  let sections = [], data = [];
  let fitter = fit ? new ChangeFitter(doc2) : null;
  let a = new SectionIter(setA.sections, setA.data), b = new SectionIter(setB.sections, setB.data);
  let pos = 0;
  for (let inserted = -1; ; ) {
    if (a.keep && b.keep) {
      let len = Math.min(a.len, b.len);
      let mods = transformModifications(a.mods, b.mods, before);
      addSection$1(sections, data, len, mods ? -2 : -1, mods);
      a.forward(len);
      b.forward(len);
      if (fitter)
        fitter.preserved(pos, pos + len);
      pos += len;
    } else if (b.ins >= 0 && (a.ins < 0 || inserted == a.i || a.off == 0 && (b.len < a.len || b.len == a.len && !before))) {
      let end = pos + b.len;
      addSection$1(sections, data, b.ins, -1, null);
      if (fitter)
        fitter.replaced(b.tokens, pos, end);
      while (pos < end) {
        if (a.done)
          throw new ValidationError("Mismatched change sets");
        let piece = Math.min(a.len, end - pos);
        if (a.ins >= 0 && inserted < a.i && a.len <= piece) {
          addSection$1(sections, data, 0, a.ins, a.tokens);
          if (fitter)
            fitter.replaced(a.tokens, pos - a.off, pos + a.len);
          inserted = a.i;
        }
        a.forward(piece);
        pos += piece;
      }
      b.next();
    } else if (a.ins >= 0) {
      let start = pos, end = pos + a.len, len = 0;
      while (pos < end) {
        if (b.keep) {
          let piece = Math.min(end - pos, b.len);
          pos += piece;
          len += piece;
          b.forward(piece);
        } else if (b.ins == 0 && pos + b.len < end) {
          if (fitter)
            fitter.replaced(b.tokens, pos, pos + b.len);
          pos += b.len;
          b.next();
        } else {
          break;
        }
      }
      if (inserted < a.i) {
        addSection$1(sections, data, len, a.ins, a.tokens);
        if (fitter)
          fitter.replaced(a.tokens, start - a.off, start + a.len);
        inserted = a.i;
      } else {
        addSection$1(sections, data, len, 0, noTokens);
      }
      a.forward(pos - start);
    } else {
      return {
        set: ChangeSet.new(sections, data),
        fix: fitter && fitter.finish()
      };
    }
  }
}
function compose(sectionsA, sectionsB, dataA, dataB) {
  let sections = [], data = dataA ? [] : null;
  let a = new SectionIter(sectionsA, dataA), b = new SectionIter(sectionsB, dataB);
  for (let open = false; ; ) {
    if (a.done && b.done) {
      return { sections, data };
    } else if (a.ins == 0) {
      addSection$1(sections, data, a.len, 0, a.tokens, open);
      a.next();
    } else if (b.len == 0 && !b.done) {
      addSection$1(sections, data, 0, b.ins, b.tokens, open);
      b.next();
    } else if (a.done || b.done) {
      throw new ValidationError("Mismatched change set lengths");
    } else {
      let len = Math.min(a.len2, b.len), sectionLen = sections.length;
      if (a.keep && b.keep) {
        let mods = combineModifications(a.mods, b.mods);
        addSection$1(sections, data, len, (data ? mods : a.ins == -2 || b.ins == -2) ? -2 : -1, mods, open);
      } else if (a.keep) {
        addSection$1(sections, data, len, b.off ? 0 : b.ins, b.off ? noTokens : b.tokens, open);
      } else if (b.keep) {
        addSection$1(sections, data, a.off ? 0 : a.len, len, data ? applyModsToSlice(a.slicePart(len), b.mods) : null, open);
      } else {
        addSection$1(sections, data, a.off ? 0 : a.len, b.off ? 0 : b.ins, b.off ? noTokens : b.tokens, open);
      }
      open = (a.ins > len || b.ins >= 0 && b.len > len) && (open || sections.length > sectionLen);
      a.forward2(len);
      b.forward(len);
    }
  }
}
class FitLevel {
  type;
  flags;
  constructor(type, flags = 0) {
    this.type = type;
    this.flags = flags | (this.type.canBeEmpty ? 0 : 1);
  }
}
const counter = {
  count: 0,
  skip() {
  },
  enterPlot() {
    this.count++;
  },
  leavePlot() {
    this.count--;
  },
  countDelta(pos, distance) {
    this.count = 0;
    return pos.advance(distance, this);
  }
};
class ChangeFitter {
  pos = 0;
  stack;
  patches = [];
  stackDelta = 0;
  inputDelta = 0;
  activeContext = null;
  activeContextPos = -1;
  schema;
  constructor(doc2) {
    this.schema = doc2.schema;
    this.stack = [new FitLevel(doc2.tag.type)];
    this.inputPos = this.delInputPos = doc2.resolve(0);
  }
  inputPos;
  delInputPos;
  get top() {
    return this.stack[this.stack.length - 1];
  }
  getPos(at) {
    let { inputPos, delInputPos } = this;
    if (inputPos.pos == at)
      return inputPos;
    if (delInputPos.pos == at)
      return delInputPos;
    return inputPos.advance(at - inputPos.pos);
  }
  preserved(from, to, sync) {
    let inputPos = this.getPos(from);
    if (sync ?? (!this.inputDelta && !this.doubleDeleteDelta && this.stackDelta)) {
      this.syncToContext(inputPos);
      this.stackDelta = 0;
    }
    this.activeContext = inputPos;
    this.activeContextPos = this.pos;
    this.inputPos = inputPos.advance(to - from, this);
  }
  lastCoverFrom = -1;
  lastCoverTo = -1;
  doubleDeleteDelta = 0;
  replaced(tokens, from, to) {
    if (from != to) {
      let overlapFrom = Math.max(from, this.lastCoverFrom);
      let overlapTo = Math.min(to, this.lastCoverTo);
      if (overlapFrom < overlapTo) {
        counter.countDelta(this.getPos(overlapFrom), overlapTo - overlapFrom);
        this.doubleDeleteDelta += counter.count;
      } else {
        this.lastCoverFrom = from;
        this.lastCoverTo = to;
      }
      this.delInputPos = counter.countDelta(this.getPos(from), to - from);
      this.inputDelta -= counter.count;
    }
    Slice.run(tokens, this, this.pos);
    if (from != to) {
      this.stackDelta = this.stack.length - (this.delInputPos.depth + 1);
    }
  }
  fit(tag) {
    if (this.schema.canContain(this.top.type, tag.type))
      return true;
    let fix = null;
    let dDelta = this.stackDelta - this.inputDelta;
    for (let depth2 = this.stack.length - 1, leave = 0, leaveCost = 0; depth2 >= 0; depth2--, leave++) {
      if (fix && leaveCost > fix.cost)
        break;
      let level = this.stack[depth2];
      let enter2 = this.schema.findWrapping(level.type, tag.type);
      if (enter2) {
        let cost = leaveCost + enter2.length * 2 - Math.max(0, Math.min(-dDelta, enter2.length));
        if (!fix || fix.cost > cost && !fix.context)
          fix = { leave, enter: enter2, cost, context: false };
      }
      if (this.activeContextPos == this.pos) {
        let top2 = this.activeContext?.parent || null;
        for (let cx = top2, i = 1; cx; cx = cx.parent, i++) {
          if (this.schema.canContain(level.type, cx.node.type)) {
            let cost = leaveCost + i * 2 - Math.max(0, Math.min(-dDelta, i));
            if (!fix || fix.cost > cost || !fix.context) {
              let enter3 = [];
              for (let scan = top2; ; scan = scan.parent) {
                enter3.unshift(scan.node.tag);
                if (scan == cx)
                  break;
              }
              fix = { leave, enter: enter3, cost, context: true };
            }
            break;
          }
        }
      }
      leaveCost += level.flags & 2 ? 0 : dDelta > leave ? 1 : 2;
    }
    if (!fix)
      return false;
    for (let i = 0; i < fix.leave; i++) {
      this.insertClose();
      this.stackDelta--;
    }
    for (let wrapper of fix.enter) {
      this.patch(0, wrapper);
      this.top.flags &= -2;
      this.stack.push(new FitLevel(wrapper.type, 2));
      this.stackDelta++;
    }
    return true;
  }
  syncToContext(context) {
    let sync = [];
    for (let level = context.parent; level; level = level.parent)
      sync.push(level.node.tag);
    sync.reverse();
    let depth2 = this.stack.length;
    while (depth2 > sync.length) {
      this.insertClose();
      depth2--;
    }
    for (let d = 1; d < Math.min(sync.length, depth2); d++) {
      if (!this.schema.sharesContent(sync[d].type, this.stack[d].type)) {
        while (depth2 > d) {
          this.insertClose();
          depth2--;
        }
        break;
      }
    }
    for (let i = depth2; i < sync.length; i++) {
      let tag = sync[i];
      this.stack.push(new FitLevel(tag.type));
      this.patch(0, tag);
    }
  }
  insertClose() {
    let { top: top2 } = this;
    if (top2.flags & 1)
      this.patch(0, this.schema.createDefault(top2.type), Plot.End);
    else
      this.patch(0, Plot.End);
    this.stack.pop();
  }
  patch(length, ...insert) {
    let prev = this.patches.length ? this.patches[this.patches.length - 1] : null;
    if (prev && prev.to == this.pos) {
      prev.to += length;
      for (let tok of insert)
        prev.insert.push(tok);
    } else {
      this.patches.push({ from: this.pos, to: this.pos + length, insert });
    }
  }
  enter(tag, inserting) {
    if (this.doubleDeleteDelta > 0) {
      this.doubleDeleteDelta--;
      this.patch(1);
    } else if (this.fit(tag)) {
      this.top.flags &= -2;
      this.stack.push(new FitLevel(tag.type));
      if (inserting)
        this.stackDelta++;
    } else {
      this.patch(1);
    }
    this.pos++;
  }
  leave(inserting) {
    if (this.doubleDeleteDelta < 0) {
      this.doubleDeleteDelta++;
      this.patch(1);
    } else if (this.stack.length > 1) {
      let { top: top2 } = this;
      if (top2.flags & 4) {
        this.patch(1);
      } else {
        if (top2.flags & 1)
          this.patch(0, this.schema.createDefault(top2.type));
        this.stack.pop();
        if (inserting)
          this.stackDelta--;
      }
    } else {
      this.patch(1);
    }
    this.pos++;
  }
  insert(node) {
    if (this.fit(node.tag))
      this.top.flags &= -2;
    else
      this.patch(node.length);
    this.pos += node.length;
  }
  open(tag) {
    this.inputDelta++;
    this.enter(tag, true);
  }
  close() {
    this.inputDelta--;
    this.leave(true);
  }
  node(node) {
    this.insert(node);
  }
  skip(node) {
    this.insert(node);
  }
  enterPlot(node) {
    this.enter(node.tag, false);
  }
  leavePlot() {
    this.leave(false);
  }
  finish() {
    for (let d = this.stack.length - 1; d >= 0; d--) {
      let level = this.stack[d];
      if (level.flags & 1) {
        this.patch(0, this.schema.createDefault(level.type));
        level.flags &= -2;
      }
      if (d)
        this.patch(0, Plot.End);
    }
    if (!this.patches.length)
      return null;
    let sections = [], data = [], pos = 0;
    for (let { from, to, insert } of this.patches) {
      addSection$1(sections, data, from - pos, -1, null);
      addSection$1(sections, data, to - from, sliceLen(insert), insert);
      pos = to;
    }
    addSection$1(sections, data, this.pos - pos, -1, null);
    return ChangeSet.new(sections, data);
  }
}
function markableSections(doc2, from, to, spanning, f) {
  doc2.iterate(from, to, (node, pos) => {
    if (pos >= from && pos + (spanning ? node.length : 1) <= to || node.isText) {
      if (node.isText ? f(node, Math.max(pos, from), Math.min(pos + node.length, to)) : f(node, pos, pos + 1))
        return false;
    }
  });
}
class SectionIter {
  sections;
  data;
  i = 0;
  len;
  off;
  ins;
  constructor(sections, data) {
    this.sections = sections;
    this.data = data;
    this.next();
  }
  next() {
    let { sections } = this;
    this.off = 0;
    if (this.i < sections.length) {
      this.len = sections[this.i++];
      this.ins = sections[this.i++];
      if (this.len == 0 && this.ins < 0)
        this.next();
    } else {
      this.len = 0;
      this.ins = -3;
    }
  }
  get keep() {
    return this.ins == -1 || this.ins == -2;
  }
  get done() {
    return this.ins == -3;
  }
  get len2() {
    return this.ins < 0 ? this.len : this.ins;
  }
  get mods() {
    return this.data ? this.data[this.i - 2 >> 1] : null;
  }
  get tokens() {
    return this.data ? this.data[this.i - 2 >> 1] : noTokens;
  }
  slicePart(len) {
    return Slice.slice(this.tokens, this.off, len == null ? void 0 : this.off + len);
  }
  forward(len) {
    if (len == this.len)
      this.next();
    else {
      this.len -= len;
      this.off += len;
    }
  }
  forward2(len) {
    if (this.keep)
      this.forward(len);
    else if (len == this.ins)
      this.next();
    else {
      this.ins -= len;
      this.off += len;
    }
  }
}
function addSection$1(sections, data, len, ins, value, forceJoin = false) {
  if (len == 0 && ins <= 0)
    return;
  let last = sections.length - 2;
  if (last >= 0 && ins <= 0 && ins == sections[last + 1]) {
    let lastValue = data ? data[data.length - 1] : null;
    let match = ins == 0 ? true : value ? lastValue && eqArray$1(lastValue, value) : !lastValue;
    if (match) {
      sections[last] += len;
      return;
    }
  }
  if (forceJoin || last >= 0 && len == 0 && sections[last] == 0) {
    sections[last] += len;
    sections[last + 1] += ins;
    if (data)
      data[data.length - 1] = Slice.concat(data[data.length - 1], value);
  } else {
    sections.push(len, ins);
    if (data)
      data.push(value);
  }
}
function isFitBarrier(plot) {
  return plot.isolating || plot.isInline;
}
function finishFit(doc2, from, to, tokens, floor = -1) {
  let deltaTokens = 0;
  for (let t of tokens) {
    if (t.tokenType == Token.Type.Open)
      deltaTokens++;
    else if (t.tokenType == Token.Type.Close)
      deltaTokens--;
  }
  let end = to;
  let deltaEnd = end.depth - from.depth;
  while (deltaTokens < deltaEnd && tokens.length && tokens[tokens.length - 1].tokenType == Token.Type.Close) {
    tokens = tokens.slice(0, tokens.length - 1);
    deltaTokens++;
  }
  while (end.parent.type.isInline)
    end = end.parent.posAfter;
  if (end.parent.type.inlineContent && end.parent.parent)
    end = end.parent.posAfter;
  let joinPos = end.pos;
  while (deltaTokens < deltaEnd && end.isAtEnd(end.parent) && end.parent.parent) {
    deltaEnd--;
    end = end.parent.posAfter;
  }
  let sections = [], data = [];
  let fitter = new ChangeFitter(doc2);
  if (from.pos) {
    addSection$1(sections, data, from.pos, -1, null);
    fitter.preserved(0, from.pos, false);
  }
  let floorLevel = floor > -1 ? fitter.stack[fitter.stack.length - 1 - floor] : null;
  if (floorLevel)
    floorLevel.flags |= 4;
  addSection$1(sections, data, to.pos - from.pos, sliceLen(tokens), tokens);
  fitter.replaced(tokens, from.pos, to.pos);
  if (floorLevel)
    floorLevel.flags &= -5;
  if (joinPos > to.pos) {
    fitter.preserved(to.pos, joinPos, false);
    addSection$1(sections, data, joinPos - to.pos, -1, null);
  }
  if (end.pos > joinPos) {
    fitter.replaced([], joinPos, end.pos);
    addSection$1(sections, data, end.pos - joinPos, 0, noTokens);
  }
  if (end.pos < doc2.length) {
    fitter.preserved(end.pos, doc2.length, true);
    addSection$1(sections, data, doc2.length - end.pos, -1, null);
  }
  let set = ChangeSet.new(sections, data);
  let fit = fitter.finish();
  return fit ? set.compose(fit) : set;
}
function fitChange(doc2, fromPos, toPos, slice) {
  let from = doc2.resolve(fromPos), to = doc2.resolve(toPos);
  let { content, context } = slice;
  if (from.parent.node.type.isTextblock && to.parent.node.type.isTextblock && (from.nodeBefore || to.nodeAfter) && content.every((c) => c.tokenType == Token.Type.Node && c.isInline)) {
    let joined = fitJoin(doc2, from, to, slice);
    if (joined)
      return joined;
  }
  if (!content.length)
    return fitDeletion(doc2, from, to);
  let fitted = placeChange(doc2, from, to, content, context);
  if (fitted.useContext)
    content = context.slice(0, fitted.useContext).reverse().concat(content);
  return finishFit(doc2, fitted.from, fitted.to, content, findFitFloor(fitted.from, slice));
}
function fitJoin(doc2, from, to, slice) {
  let { parent } = from, { content, context } = slice;
  let start = from;
  while (from.isAtStart(parent) && to.pos > parent.end) {
    if (!parent.parent)
      break;
    start = parent.posBefore;
    parent = parent.parent;
  }
  let innerType = parent.node.type;
  if (parent != from.parent) {
    let fit;
    for (let i = 0; i < context.length; i++) {
      if (doc2.schema.canContain(innerType, context[i].type)) {
        fit = context.slice(0, i + 1);
        break;
      }
    }
    if (!fit)
      fit = doc2.schema.findWrapping(parent.node.type, Leaf.Text);
    if (!fit)
      return null;
    content = fit.slice().reverse().concat(content);
    innerType = fit[0].type;
  }
  return finishFit(doc2, start, to, content);
}
function endsIn(pos, parent) {
  for (let cur = pos.parent, at = pos.pos; ; at++) {
    if (cur.start == parent.start)
      return at;
    if (cur.end != at)
      return null;
    let next = cur.parent;
    if (!next)
      return null;
    cur = next;
  }
}
function placeChange(doc2, from, to, tokens, context) {
  if (tokens.length && tokens[0].tokenType == Token.Type.Close)
    return { from, to, useContext: 0 };
  let preferredContext = -1;
  for (let i = 0; i < context.length; i++) {
    let next = context[i];
    if (next.type.defining)
      preferredContext = i;
    else if (!next.isTextblock)
      break;
  }
  let firstType = null, closeCount = 0;
  for (let i = 0, opened = 0; i < tokens.length; i++) {
    let tok = tokens[i];
    if (tok.tokenType == Token.Type.Close) {
      if (opened)
        opened--;
      else
        closeCount++;
    } else {
      if (!i)
        firstType = tok.type;
      if (tok.tokenType == Token.Type.Open)
        opened++;
    }
  }
  let found, foundCost = 1e8;
  let neutral = true;
  for (let start = from; start.isAtStart(start.parent); ) {
    let { parent } = start;
    let toEnd = endsIn(to, parent);
    if (toEnd == null && !closeCount)
      break;
    if (!parent.type.neutral)
      neutral = false;
    for (let i = -1, type; i < context.length; i++) {
      if (i >= 0)
        type = context[i].type;
      else if (!firstType)
        continue;
      else
        type = firstType;
      if (doc2.schema.canContain(parent.type, type)) {
        let cost = (neutral ? 0 : 2) + (i < preferredContext ? context.length - i : i - preferredContext) + (toEnd ? 0 : 1e7);
        if (foundCost > cost) {
          found = { from: start, to: toEnd == null ? to : doc2.resolve(toEnd), useContext: i + 1 };
          foundCost = cost;
        }
      }
    }
    if (isFitBarrier(parent.type) || !parent.parent)
      break;
    start = parent.posBefore;
  }
  if (found)
    return found;
  if (from.pos == to.pos && !from.inText) {
    let cx = from.parent;
    for (let before = from.index ? null : from, after = from.isAtEnd(from.parent) ? from : null; before || after; ) {
      for (let i = -1; i < context.length; i++) {
        let type = i >= 0 ? context[i].type : firstType;
        if (!type)
          continue;
        if (doc2.schema.canContain(cx.node.type, type)) {
          let pos = before || after;
          return { from: pos, to: pos, useContext: i + 1 };
        }
      }
      if (isFitBarrier(cx.node.type) || !cx.parent)
        break;
      before = before && !before.index ? cx.posBefore : null;
      after = after && after.pos == cx.end ? cx.posAfter : null;
      cx = cx.parent;
    }
  }
  return { from, to, useContext: 0 };
}
function getExcessAtomCloseTokens(slice) {
  if (!slice.context.length)
    return [];
  let found = [], depth2 = 0, minDepth = 0;
  for (let token of slice.content) {
    if (token.tokenType == Token.Type.Open)
      depth2++;
    else if (token.tokenType == Token.Type.Close)
      minDepth = Math.min(--depth2, minDepth);
  }
  for (let i = -1, index = slice.context.length - 1; i >= minDepth && index >= 0; i--, index--) {
    let plot = slice.context[index];
    if (plot.type.isolating)
      found.push(plot.type);
  }
  return found;
}
function findFitFloor(from, slice) {
  let excess;
  for (let { parent } = from, off = 0; parent.parent; parent = parent.parent, off++) {
    if (parent.type.isolating) {
      if (!excess)
        excess = getExcessAtomCloseTokens(slice);
      if (excess.length && excess[0] == parent.type)
        excess.shift();
      else
        return off;
    }
  }
  return -1;
}
function fitDeletion(doc2, from, to) {
  let toDepth = to.depth;
  let replFrom = from, replTo = to;
  for (let cx = from.parent, cxTo = to.parent, depth2 = from.depth, start = from.pos, end = to.pos; cx.parent; start--, cx = cx.parent, depth2--) {
    if (cx.start != start || isFitBarrier(cx.node.type))
      break;
    while (toDepth > depth2) {
      cxTo = cxTo.parent;
      toDepth--;
      end++;
    }
    let toAtEnd = toDepth == depth2 && cxTo.end == end;
    if (!cx.node.inlineContent && toAtEnd && cx.parent.start == cxTo.parent.start && !(from.parent.start == to.parent.start && from.parent.node.inlineContent)) {
      replFrom = cx.posBefore;
      replTo = cx.posAfter;
    }
  }
  return finishFit(doc2, replFrom, replTo, noTokens);
}
function parse(schema, doc2, options = {}) {
  let top2 = new NodeContext(schema.docTag, 4, null);
  let cx = new ParseContext(schema, ruleSet(schema, options), options, top2);
  cx.parseChildren(doc2, [], false);
  cx.sync(top2);
  return cx.finishNode(cx.top);
}
parse = /* @__PURE__ */ (function(parse2) {
  function slice(schema, doc2, options = {}) {
    let rules = ruleSet(schema, options);
    let top2 = new NodeContext(guessParent(doc2, schema, rules), 4 | 1 | 2, null);
    let cx = new ParseContext(schema, rules, options, top2);
    cx.parseChildren(doc2, [], true);
    cx.sync(top2);
    let tokens = [], context = [];
    let emitTokens = (children, openStart, openEnd) => {
      for (let i = 0; i < children.length; i++) {
        let child = children[i];
        if (openStart && i == 0 && child.isPlot && (cx.open.get(child) || 0) & 1) {
          if (children.length == 1 && openEnd && (cx.open.get(child) || 0) & 2) {
            emitTokens(child.content, true, true);
          } else {
            emitTokens(child.content, true, false);
            tokens.push(Plot.End);
          }
          context.push(child.tag);
        } else if (openEnd && i == children.length - 1 && child.isPlot && (cx.open.get(child) || 0) & 2) {
          tokens.push(child.tag);
          emitTokens(child.content, false, true);
        } else {
          tokens.push(child);
        }
      }
    };
    emitTokens(top2.children, true, true);
    return Slice.of(tokens, context);
  }
  parse2.slice = slice;
  (function(Rule) {
    const schemaCache2 = /* @__PURE__ */ new WeakMap();
    function addByPrec(array, value) {
      let prec = value.precedence ?? 0, i = array.length;
      while (i > 0 && prec > (array[i - 1].precedence ?? 0))
        i--;
      array.splice(i, 0, value);
    }
    class Set3 {
      rules;
      elementRules = [];
      attributeRules = [];
      constructor(rules) {
        this.rules = rules;
        for (let rule of rules)
          addByPrec("selector" in rule ? this.elementRules : this.attributeRules, rule);
      }
      static of(rules) {
        return new Set3(rules);
      }
      static fromSchema(schema) {
        let cached = schemaCache2.get(schema);
        if (cached)
          return cached;
        let rules = [];
        for (let tag of schema.nodes) {
          let { spec: { shape, parseRules: parseRules2 } } = tag;
          if ("element" in shape && shape.element && (shape.readElement || tag.default))
            rules.push({
              selector: shape.selector || shape.element,
              readElement: shape.readElement,
              tag
            });
          if (parseRules2)
            for (let rule of parseRules2)
              rules.push({
                ...rule,
                tag: rule.tag || tag
              });
        }
        for (let mark of schema.marks) {
          let { shape, parseRules: parseRules2 } = mark.spec;
          if (parseRules2)
            for (let rule of parseRules2)
              rules.push({ ...rule, mark: rule.mark || mark });
          if ("element" in shape && (shape.readElement || mark.default)) {
            rules.push({
              selector: shape.selector || shape.element,
              readElement: shape.readElement,
              mark
            });
          } else if ("attribute" in shape) {
            if (shape.readAttribute) {
              rules.push({
                attribute: shape.attribute,
                readAttribute: shape.readAttribute,
                mark
              });
            } else if (typeof shape.value == "string") {
              rules.push({
                attribute: shape.attribute,
                value: shape.value,
                mark
              });
            } else if (shape.value === 0) {
              rules.push({
                attribute: shape.attribute,
                readAttribute: (param) => param,
                mark
              });
            }
          }
        }
        let result = new Rule.Set(rules);
        schemaCache2.set(schema, result);
        return result;
      }
      matchElement(elt) {
        for (let rule of this.elementRules) {
          if (elt.matches(rule.selector)) {
            if (!rule.readElement)
              return Object.prototype.hasOwnProperty.call(rule, "param") ? { rule, value: rule.param } : { rule };
            let result = rule.readElement(elt);
            if (result === parse2.Reject)
              continue;
            return { rule, value: result };
          }
        }
        return null;
      }
    }
    Rule.Set = Set3;
  })(parse2.Rule || (parse2.Rule = {}));
  parse2.Reject = /* @__PURE__ */ Symbol("reject");
  return parse2;
})(parse);
function ruleSet(schema, options) {
  return options.ruleSet || parse.Rule.Set.fromSchema(schema);
}
class ParseContext {
  schema;
  rules;
  options;
  top;
  open = /* @__PURE__ */ new Map();
  constructor(schema, rules, options, top2) {
    this.schema = schema;
    this.rules = rules;
    this.options = options;
    this.top = top2;
  }
  parseChildren(parent, marks, endOfSlice, ignore) {
    for (let ch = parent.firstChild; ch; ch = ch.nextSibling) {
      if (ch.nodeType == 1)
        this.parseElement(ch, marks, endOfSlice && !ch.nextSibling);
      else if (ch.nodeType == 3 && !(ignore && (typeof ignore == "string" ? ch.matches(ignore) : ignore(ch))))
        this.parseTextNode(ch, marks);
    }
  }
  ignoreElement(elt, marks) {
    if (elt.nodeName == "BR" && !this.top.tag.inlineContent)
      this.findPlace(Leaf.Text.of("-"), marks, false);
  }
  parseElement(elt, marks, endOfSlice) {
    let name = elt.nodeName.toLowerCase();
    if (name in normalizers)
      normalizers[name](elt);
    let match = this.rules.matchElement(elt);
    if (match ? match.rule.ignore === true : ignoreTags.has(name)) {
      this.ignoreElement(elt, marks);
    } else if (!match || match.rule.ignore === "skip") {
      let sync, top2 = this.top;
      if (blockTags.has(name)) {
        if (top2.children.length && top2.children[0].isInline && top2.parent)
          this.close();
        sync = true;
      }
      let innerMarks = match && match.rule.ignore ? marks : this.parseAttributes(elt, marks);
      if (innerMarks)
        this.parseChildren(elt, innerMarks, endOfSlice);
      if (sync)
        this.sync(top2);
    } else {
      let innerMarks = this.parseAttributes(elt, marks);
      if (innerMarks && match.rule.marksFrom) {
        let inner = elt.querySelector(match.rule.marksFrom);
        if (inner)
          innerMarks = this.parseAttributes(inner, innerMarks);
      }
      if (innerMarks)
        this.parseElementByRule(elt, match, innerMarks, endOfSlice);
    }
  }
  parseElementByRule(elt, match, marks, endOfSlice) {
    let sync, isLeaf = false, { rule } = match, hasValue = Object.prototype.hasOwnProperty.call(match, "value");
    if (rule.tag) {
      let tag = rule.tag instanceof BaseTag ? rule.tag : hasValue ? rule.tag.of(match.value) : rule.tag.default;
      if (!tag)
        throw new SchemaError(`Parse rule for ${rule.selector} is missing a parameter`);
      if (tag.isPlot) {
        let innerMarks = this.enter(tag, marks, endOfSlice, elt);
        if (innerMarks) {
          sync = true;
          marks = innerMarks;
        }
      } else {
        this.insertNode(tag, marks);
        isLeaf = true;
      }
    } else {
      let mark = rule.mark instanceof Mark ? rule.mark : rule.mark instanceof Mark.Type ? hasValue ? rule.mark.of(match.value) : rule.mark.default : null;
      if (!mark)
        throw new Error(`Parse rule for ${rule.selector} does not produce a mark`);
      marks = marks.concat(mark);
    }
    let startIn = this.top;
    if (!isLeaf) {
      let content = elt;
      if (typeof rule.contentElement == "string")
        content = elt.querySelector(rule.contentElement) || elt;
      else if (typeof rule.contentElement == "function")
        content = rule.contentElement(elt);
      this.parseChildren(content, marks, endOfSlice, rule.ignoreContent);
    }
    if (sync && this.sync(startIn))
      this.close();
  }
  parseTextNode(dom, marks) {
    let text = dom.nodeValue;
    if (!this.top.tag.type.preserveWhitespace && this.options.collapseWhiteSpace !== false) {
      if (!this.top.tag.inlineContent && !/[^ \t\r\n\u000c]/.test(text))
        return;
      text = text.replace(/[ \t\r\n\u000c]+/g, " ");
      if (/^ /.test(text)) {
        let nodeBefore = this.top.children[this.top.children.length - 1];
        if (nodeBefore ? nodeBefore == this.schema.lineBreak || nodeBefore.is(Leaf.Text) && / $/.test(nodeBefore.param) : !(this.top.flags & 1))
          text = text.slice(1);
      }
      if (text)
        this.insertNode(Leaf.text(text), marks);
    } else if (this.top.tag.type.preserveWhitespace && this.schema.lineBreak) {
      let lines = text.split(/\r?\n|\r/g);
      for (let i = 0; i < lines.length; i++) {
        if (i)
          this.insertNode(this.schema.lineBreak, marks);
        if (lines[i])
          this.insertNode(Leaf.text(lines[i]), marks);
      }
    } else {
      text = text.replace(/\r?\n|\r/g, " ");
      if (text)
        this.insertNode(Leaf.text(text), marks);
    }
  }
  parseAttributes(elt, marks) {
    let matched = /* @__PURE__ */ new Set(), style = elt.style, hasStyles = style && style.length > 0;
    for (let rule of this.rules.attributeRules)
      if (!matched.has(rule.attribute)) {
        let isStyle = /^style\//.test(rule.attribute);
        let value = !isStyle ? elt.getAttribute(rule.attribute) : hasStyles && style.getPropertyValue(rule.attribute.slice(6)) || null;
        if (value == null)
          continue;
        let hasParam = Object.prototype.hasOwnProperty.call(rule, "param"), param = rule.param;
        if (rule.readAttribute) {
          param = rule.readAttribute(value);
          hasParam = true;
          if (param == parse.Reject)
            continue;
        } else if (rule.value != null && rule.value != value) {
          continue;
        }
        if (rule.ignore)
          return null;
        if (rule.consuming !== false)
          matched.add(rule.attribute);
        if (rule.clearMark) {
          marks = marks.filter((p) => !rule.clearMark(p));
        } else {
          let mark = rule.mark instanceof Mark ? rule.mark : rule.mark instanceof Mark.Type ? hasParam ? rule.mark.of(param) : rule.mark.default : null;
          if (!mark)
            throw new Error(`Parse rule for ${rule.attribute} does not produce a mark (or have ignore/clearMark properties)`);
          marks = marks.concat(mark);
        }
      }
    return marks;
  }
  insertNode(node, marks) {
    let innerMarks = this.findPlace(node.tag, marks, false);
    if (innerMarks) {
      let top2 = this.top;
      for (let p of innerMarks)
        if (this.schema.markAllowed(p.type, node.type))
          node = node.withMarks(p.addToSet(node.marks));
      for (let p of node.tag.marks)
        node = node.withMarks(p.addToSet(node.marks));
      node.pushTo(top2.children);
      return true;
    }
    return false;
  }
  findPlace(tag, marks, endOfSlice) {
    let route, under;
    for (let cx = this.top; ; cx = cx.parent) {
      let found = this.schema.findWrapping(cx.tag.type, tag.type);
      if (found && (!route || route.length > found.length)) {
        route = found;
        under = cx;
        if (!found.length)
          break;
      }
      if (cx.flags & 4)
        break;
    }
    if (!route)
      return null;
    this.sync(under);
    for (let i = 0; i < route.length; i++)
      marks = this.enterInner(route[i], marks, endOfSlice, null);
    return marks;
  }
  enter(tag, marks, endOfSlice, elt) {
    let innerMarks = this.findPlace(tag, marks, endOfSlice);
    if (innerMarks)
      innerMarks = this.enterInner(tag, marks, endOfSlice, elt);
    return innerMarks;
  }
  enterInner(tag, marks, endOfSlice, element) {
    marks = marks.filter((p) => {
      if (!this.schema.markAllowed(p.type, tag.type))
        return true;
      tag = tag.withMarks(p.addToSet(tag.marks));
      return false;
    });
    let open = (this.top.children.length ? 0 : this.top.flags & 1) | (endOfSlice ? this.top.flags & 2 : 0);
    if (open && element && this.options.isOpen) {
      let test = this.options.isOpen(element, tag);
      if (!test || test == "end")
        open &= -2;
      if (!test || test == "start")
        open &= -3;
    }
    this.top = new NodeContext(tag, (element ? 4 : 0) | open, this.top);
    return marks;
  }
  sync(to) {
    if (!this.top.isIn(to))
      return false;
    while (this.top != to)
      this.close();
    return true;
  }
  close() {
    let parent = this.top.parent;
    parent.children.push(this.finishNode(this.top));
    this.top = parent;
  }
  finishNode(cx) {
    if (!(cx.flags & 2) && cx.children.length && !cx.tag.type.preserveWhitespace && this.options.collapseWhiteSpace !== false) {
      let last = cx.children[cx.children.length - 1].tag, m;
      if (last.is(Leaf.Text) && (m = /[ \t\r\n\u000c]+$/.exec(last.param))) {
        let len = last.length - m[0].length;
        if (!len)
          cx.children.pop();
        else
          cx.children[cx.children.length - 1] = last.sliceText(0, len);
      }
    }
    let open = cx.flags & (2 | 1);
    if (!open && !cx.tag.type.canBeEmpty && cx.tag.isPlot && !cx.children.length)
      cx.children.push(this.schema.createDefault(cx.tag.type));
    let node = cx.tag.isDoc ? this.schema.doc(cx.children) : cx.tag.create(cx.children);
    if (open)
      this.open.set(node, open);
    return node;
  }
}
class NodeContext {
  tag;
  flags;
  parent;
  children = [];
  constructor(tag, flags, parent) {
    this.tag = tag;
    this.flags = flags;
    this.parent = parent;
  }
  isIn(parent) {
    for (let cx = this; cx; cx = cx.parent)
      if (cx == parent)
        return true;
    return false;
  }
}
function normalizeList(dom) {
  for (let child = dom.firstChild, prevItem = null; child; child = child.nextSibling) {
    if (child.nodeType != 1)
      continue;
    let name = child.nodeName.toLowerCase();
    if (prevItem && (name == "ol" || name == "ul")) {
      prevItem.appendChild(child);
      child = prevItem;
    } else {
      prevItem = name == "li" ? child : null;
    }
  }
}
const normalizers = { ol: normalizeList, ul: normalizeList };
const ignoreTags = /* @__PURE__ */ (() => /* @__PURE__ */ new Set(["head", "noscript", "object", "script", "style", "title"]))();
const blockTags = /* @__PURE__ */ (() => /* @__PURE__ */ new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "canvas",
  "dd",
  "div",
  "dl",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hgroup",
  "hr",
  "li",
  "noscript",
  "ol",
  "output",
  "p",
  "pre",
  "section",
  "table",
  "tfoot",
  "ul"
]))();
function guessParent(content, schema, rules) {
  let tags = [], blocks = 0;
  let explore = (node) => {
    if (node.nodeType == 3) {
      tags.push(Leaf.Text);
    } else if (node.nodeType == 1) {
      if (blockTags.has(node.nodeName.toLowerCase()))
        blocks++;
      let match = rules.matchElement(node);
      if (match && match.rule.tag) {
        tags.push(Node.Type.get(match.rule.tag));
      } else if (!(match && match.rule.ignore)) {
        for (let ch = node.firstChild; ch; ch = ch.nextSibling)
          explore(ch);
      }
    }
  };
  explore(content);
  let best, bestCost = 0;
  for (let parent of schema.nodes)
    if (parent.isPlot && parent.default) {
      let cost = parent.isDoc ? -1 : 0;
      if (blocks > 1 && parent.inlineContent)
        cost += 5;
      for (let child of tags) {
        let fit = schema.findWrapping(parent, child);
        cost += fit ? fit.length * 2 : 1e3;
      }
      if (!best || bestCost > cost) {
        best = parent.default;
        bestCost = cost;
      }
    }
  return best;
}
class SerializeContext {
  openAttr;
  emitNewlines;
  override;
  constructor(options, openAttr) {
    this.openAttr = openAttr;
    this.emitNewlines = options.emitNewlines !== false;
    this.override = options.override;
  }
}
function serialize(doc2, options = {}) {
  return Elt.Fragment.create(serializeChildren(doc2.content, new SerializeContext(options)));
}
serialize = /* @__PURE__ */ (function(serialize2) {
  function node(node2, options = {}) {
    return serializeChildren([node2], new SerializeContext(options))[0];
  }
  serialize2.node = node;
  function slice(slice2, options = {}) {
    return Elt.Fragment.create(serializeChildren(flattenSlice(slice2.content, slice2.context, options.includeContext || 0, !!options.openAttr), new SerializeContext(options, options.openAttr)));
  }
  serialize2.slice = slice;
  return serialize2;
})(serialize);
const genericTag = /* @__PURE__ */ (() => Plot.define("generic", {
  blockContent: Node.Group.All,
  shape: { element: "div" }
}))();
const openMark = /* @__PURE__ */ (() => Mark.Type.define("Open", {
  shape: { attribute: "wg-open", value: 0 },
  target: Node.Group.All
}))();
function flattenSlice(content, context, includeContext, markOpen) {
  let depth2 = 0, i = 0, scan = (inner) => {
    let result2 = [];
    for (; i < content.length; ) {
      let tok = content[i++];
      if (tok.tokenType == Token.Type.Close) {
        if (inner)
          break;
        let tag = depth2 < context.length ? context[depth2++] : genericTag;
        if (markOpen)
          tag = tag.withMarks(openMark.of("start").addToSet(tag.marks));
        result2 = [tag.create(result2)];
      } else if (tok.tokenType == Token.Type.Open) {
        let content2 = scan(true), tag = tok;
        if (markOpen)
          tag = tag.withMarks(openMark.of("end").addToSet(tag.marks));
        result2.push(tag.create(content2));
      } else {
        result2.push(tok);
      }
    }
    return result2;
  };
  let result = scan(false);
  while (depth2 < includeContext && depth2 < context.length) {
    let tag = context[depth2++];
    if (markOpen)
      tag = tag.withMarks(openMark.of("start end").addToSet(tag.marks));
    result = [tag.create(result)];
  }
  return result;
}
function serializeNodeInner(node, cx) {
  let markAttrs = Attributes.none, targeted;
  for (let mark of node.tag.marks)
    if (mark.type.attribute) {
      if (mark.type == openMark) {
        markAttrs = Attributes.merge(markAttrs, [cx.openAttr, mark.value]);
      } else {
        let { target, get } = mark.type.attribute, attrs = get(mark.value);
        if (target && !node.isText) {
          (targeted || (targeted = [])).push({ attrs, target });
        } else if (!node.isText || mark.spanning) {
          markAttrs = Attributes.merge(markAttrs, attrs);
        }
      }
    }
  if (node.is(Leaf.Text))
    return markAttrs.length ? Elt.create("span", markAttrs, [node.param]) : node.param;
  let children;
  if (node.isLeaf) {
    children = [];
  } else {
    let { content } = node;
    if (cx.emitNewlines && node.type.preserveWhitespace)
      content = lineBreaksToNewlines(content);
    children = serializeChildren(content, cx);
  }
  let elt = cx.override && cx.override(node.tag) || node.type.shape.create(node.tag.param);
  if (markAttrs.length)
    elt = elt.addAttrs(markAttrs);
  if (targeted)
    for (let { attrs, target } of targeted)
      elt = elt.addAttrs(attrs, target);
  return elt.hasContent ? withContent(elt, children) : elt;
}
function withContent(elt, content) {
  let children = [];
  for (let ch of elt.children) {
    if (ch === 0)
      for (let inner of content)
        children.push(inner);
    else if (typeof ch == "string")
      children.push(ch);
    else
      children.push(withContent(ch, content));
  }
  return Elt.create(elt.tagName, elt.attrs, children);
}
function lineBreaksToNewlines(nodes) {
  if (!nodes.some((n) => n.type.hasRole(Node.Role.LineBreak)))
    return nodes;
  let result = [], lastText = false;
  for (let node of nodes) {
    let next = node.type.hasRole(Node.Role.LineBreak) ? Leaf.text("\n", node.marks) : node;
    if (lastText && next instanceof Plot)
      next.pushTo(result);
    else
      result.push(next);
    lastText = next.isText;
  }
  return result;
}
class EltCx {
  tagName;
  attrs;
  parent;
  children = [];
  constructor(tagName, attrs, parent) {
    this.tagName = tagName;
    this.attrs = attrs;
    this.parent = parent;
  }
  pop() {
    let repr = Elt.create(this.tagName, this.attrs, this.children);
    let parent = this.parent;
    parent.children.push(repr);
    return parent;
  }
}
function serializeChildren(children, cx) {
  let active = [], top2 = new EltCx("", Attributes.none, null);
  for (let child of children) {
    if (active.length || child.marks.some((p) => p.type.element)) {
      let keep = 0, rendered = 0, eltMarks = [];
      for (let mark of child.marks)
        if (mark.type.element)
          eltMarks.push(mark);
      while (keep < active.length && rendered < eltMarks.length) {
        let next = eltMarks[rendered];
        if (!next.eq(active[keep]) || !next.type.spanning)
          break;
        keep++;
        rendered++;
      }
      while (keep < active.length) {
        top2 = top2.pop();
        active.pop();
      }
      while (rendered < eltMarks.length) {
        let add = eltMarks[rendered++];
        let repr = add.type.element;
        top2 = new EltCx(repr.name, repr.attrs(add.value), top2);
        active.push(add);
      }
    }
    top2.children.push(serializeNodeInner(child, cx));
  }
  for (let i = 0; i < active.length; i++)
    top2 = top2.pop();
  return top2.children;
}
let rangeFrom = [], rangeTo = [];
(() => {
  let numbers = "lc,34,7n,7,7b,19,,,,2,,2,,,20,b,1c,l,g,,2t,7,2,6,2,2,,4,z,,u,r,2j,b,1m,9,9,,o,4,,9,,3,,5,17,3,1n,9,16,o,,x,1i,3,,i,,7,a,2,t,3,1k,,,7,2,2,2,3,9,,a,2,q,,2,3,1k,,,5,4,2,2,3,3,,u,2,3,,b,3,1k,,,8,,3,,3,k,2,m,6,,3,1k,,,7,2,2,2,3,7,3,a,2,u,,1n,5,3,3,,4,9,,14,5,1j,,,7,,3,,4,7,2,b,2,t,3,1k,,,7,,3,,4,7,2,b,2,f,,c,4,1j,2,,7,,3,,4,9,,a,2,t,3,1y,,4,6,,,,8,i,2,1p,,,8,c,8,2q,,,a,b,7,21,2,r,,,,,,4,2,1d,k,,2,5,b,,10,9,,2u,b,,6,n,4,4,3,g,4,d,,,3,6,,f,,jj,3,qa,4,s,3,t,2,u,2,1s,w,9,,19,3,,,39,2,y,,3a,c,4,c,63,5,1l,a,,,,,2,o,2,,1c,1a,2,c,k,5,1b,h,12,9,c,3,u,d,1k,e,1c,k,48,3,,l,4,,6,,2,3,5i,1s,ek,,5f,x,2da,3,3x,,2o,w,fe,6,2x,2,n9w,4,,a,w,2,28,2,7k,,3,,4,,n,5,4,,2b,2,1e,i,q,i,d,,12,8,p,d,18,4,1b,e,10,,1v,e,c,,8,2,1a,,1f,,,3,2,2,5,2,,,15,5,5,2,6k,8,,2,fn4,,kh,g,g,g,a6,2,gt,,6a,,45,5,1ae,3,,2,5,4,14,3,4,,4l,2,fx,4,1t,5,8t,2,25,6,1y,b,1d,4,3e,3,1h,f,15,,2,2,a,4,19,b,7,,1p,3,10,e,g,2,18,,c,3,1c,e,8,4,,2,2k,c,6,,2,,4d,c,l,4,1j,2,,7,2,2,2,3,9,,a,2,2,7,3,5,1v,9,,,2,,,4,,5,,,e,2,2a,i,n,,29,k,6j,7,2,9,r,2,2a,h,2y,d,2t,3,2,a,74,f,6t,6,,2,2,4,,,,2,3x,7,2,7,3,,s,a,14,7,,4,8,,9,b,1a,g,5i,8,5j,8,,8,2a,m,,e,3e,6,3,,,2,,7,,,1u,5,,2,,5,9n,4,9,2,,,1c,7,3,5,n,,44l,,6,f,8ug,i,1xc,5,1n,7,t4,,,1j,7,4,29,,b,2,f57,2,3mp,1a,2,n,f2,5,3,6,8,8,2,7,u,4,44,3,1iz,1j,4,1e,8,,e,,m,5,,f,11s,7,,h,2,7,,2,,5,2s,,4g,7,af,,1p,4,e4,4,72,2,6r,,2,,7,2,5,,d6,7,31,7,240,5".split(",").map((s) => s ? parseInt(s, 36) : 1);
  for (let i = 0, n = 0; i < numbers.length; i++)
    (i % 2 ? rangeTo : rangeFrom).push(n = n + numbers[i]);
})();
function isExtendingChar(code) {
  if (code < 768) return false;
  for (let from = 0, to = rangeFrom.length; ; ) {
    let mid = from + to >> 1;
    if (code < rangeFrom[mid]) to = mid;
    else if (code >= rangeTo[mid]) from = mid + 1;
    else return true;
    if (from == to) return false;
  }
}
function isRegionalIndicator(code) {
  return code >= 127462 && code <= 127487;
}
const ZWJ = 8205;
function findClusterBreak(str, pos, forward = true, includeExtending = true) {
  return (forward ? nextClusterBreak : prevClusterBreak)(str, pos, includeExtending);
}
function nextClusterBreak(str, pos, includeExtending) {
  if (pos == str.length) return pos;
  if (pos && surrogateLow(str.charCodeAt(pos)) && surrogateHigh(str.charCodeAt(pos - 1))) pos--;
  let prev = codePointAt(str, pos);
  pos += codePointSize$1(prev);
  while (pos < str.length) {
    let next = codePointAt(str, pos);
    if (prev == ZWJ || next == ZWJ || includeExtending && isExtendingChar(next)) {
      pos += codePointSize$1(next);
      prev = next;
    } else if (isRegionalIndicator(next)) {
      let countBefore = 0, i = pos - 2;
      while (i >= 0 && isRegionalIndicator(codePointAt(str, i))) {
        countBefore++;
        i -= 2;
      }
      if (countBefore % 2 == 0) break;
      else pos += 2;
    } else {
      break;
    }
  }
  return pos;
}
function prevClusterBreak(str, pos, includeExtending) {
  while (pos > 1) {
    let found = nextClusterBreak(str, pos - 2, includeExtending);
    if (found < pos) return found;
    pos--;
  }
  return 0;
}
function codePointAt(str, pos) {
  let code0 = str.charCodeAt(pos);
  if (!surrogateHigh(code0) || pos + 1 == str.length) return code0;
  let code1 = str.charCodeAt(pos + 1);
  if (!surrogateLow(code1)) return code0;
  return (code0 - 55296 << 10) + (code1 - 56320) + 65536;
}
function surrogateLow(ch) {
  return ch >= 56320 && ch < 57344;
}
function surrogateHigh(ch) {
  return ch >= 55296 && ch < 56320;
}
function codePointSize$1(code) {
  return code < 65536 ? 1 : 2;
}
function dec(str) {
  let result = [];
  for (let i = 0; i < str.length; i++)
    result.push(1 << +str[i]);
  return result;
}
const LowTypes = /* @__PURE__ */ dec("88888888888888888888888888888888888666888888787833333333337888888000000000000000000000000008888880000000000000000000000000088888888888888888888888888888888888887866668888088888663380888308888800000000000000000000000800000000000000000000000000000008");
const ArabicTypes = /* @__PURE__ */ dec("4444448826627288999999999992222222222222222222222222222222222222222222222229999999999999999999994444444444644222822222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222999999949999999229989999223333333333");
const Brackets = /* @__PURE__ */ (() => {
  let result = /* @__PURE__ */ Object.create(null);
  for (let p of ["()", "[]", "{}"]) {
    let l = p.charCodeAt(0), r = p.charCodeAt(1);
    result[l] = r;
    result[r] = -l;
  }
  return result;
})();
const BracketStack = [];
function charType$1(ch) {
  return ch <= 247 ? LowTypes[ch] : 1424 <= ch && ch <= 1524 ? 2 : 1536 <= ch && ch <= 1785 ? ArabicTypes[ch - 1536] : 1774 <= ch && ch <= 2220 ? 4 : 8192 <= ch && ch <= 8204 ? 256 : 64336 <= ch && ch <= 65023 ? 4 : ch == 65532 ? 256 : 1;
}
const BidiRE = /[\u0590-\u05f4\u0600-\u06ff\u0700-\u08ac\ufb50-\ufdff]/;
class BidiSpan {
  from;
  to;
  level;
  get ltr() {
    return this.level % 2 == 0;
  }
  constructor(from, to, level) {
    this.from = from;
    this.to = to;
    this.level = level;
  }
  side(end, ltr) {
    return this.ltr == ltr == end ? this.to : this.from;
  }
  forward(forward, ltr) {
    return forward == (this.ltr == ltr);
  }
  static find(order, index, assoc) {
    let maybe = -1;
    for (let i = 0; i < order.length; i++) {
      let span = order[i];
      if (span.from <= index && span.to >= index && (maybe < 0 || (assoc != 0 ? assoc < 0 ? span.from < index : span.to > index : order[maybe].level > span.level)))
        maybe = i;
    }
    if (maybe < 0)
      throw new RangeError("Index out of range");
    return maybe;
  }
  static strongDir(ch) {
    let type = charType$1(ch);
    if (type == 1)
      return true;
    if (type == 2 || type == 4)
      return false;
    return null;
  }
}
const types = [];
function computeCharTypes(line, rFrom, rTo, isolates, outerType) {
  for (let iI = 0; iI <= isolates.length; iI++) {
    let from = iI ? isolates[iI - 1].to : rFrom, to = iI < isolates.length ? isolates[iI].from : rTo;
    let prevType = iI ? 256 : outerType;
    for (let i = from, prev = prevType, prevStrong = prevType; i < to; i++) {
      let type = charType$1(line.charCodeAt(i));
      if (type == 512)
        type = prev;
      else if (type == 8 && prevStrong == 4)
        type = 16;
      types[i] = type == 4 ? 2 : type;
      if (type & 7)
        prevStrong = type;
      prev = type;
    }
    for (let i = from, prev = prevType, prevStrong = prevType; i < to; i++) {
      let type = types[i];
      if (type == 128) {
        if (i < to - 1 && prev == types[i + 1] && prev & 24)
          type = types[i] = prev;
        else
          types[i] = 256;
      } else if (type == 64) {
        let end = i + 1;
        while (end < to && types[end] == 64)
          end++;
        let replace = i && prev == 8 || end < rTo && types[end] == 8 ? prevStrong == 1 ? 1 : 8 : 256;
        for (let j = i; j < end; j++)
          types[j] = replace;
        i = end - 1;
      } else if (type == 8 && prevStrong == 1) {
        types[i] = 1;
      }
      prev = type;
      if (type & 7)
        prevStrong = type;
    }
  }
}
function processBracketPairs(line, rFrom, rTo, isolates, outerType) {
  let oppositeType = outerType == 1 ? 2 : 1;
  for (let iI = 0, sI = 0, context = 0; iI <= isolates.length; iI++) {
    let from = iI ? isolates[iI - 1].to : rFrom, to = iI < isolates.length ? isolates[iI].from : rTo;
    for (let i = from, ch, br, type; i < to; i++) {
      if (br = Brackets[ch = line.charCodeAt(i)]) {
        if (br < 0) {
          for (let sJ = sI - 3; sJ >= 0; sJ -= 3) {
            if (BracketStack[sJ + 1] == -br) {
              let flags = BracketStack[sJ + 2];
              let type2 = flags & 2 ? outerType : !(flags & 4) ? 0 : flags & 1 ? oppositeType : outerType;
              if (type2)
                types[i] = types[BracketStack[sJ]] = type2;
              sI = sJ;
              break;
            }
          }
        } else if (BracketStack.length == 189) {
          break;
        } else {
          BracketStack[sI++] = i;
          BracketStack[sI++] = ch;
          BracketStack[sI++] = context;
        }
      } else if ((type = types[i]) == 2 || type == 1) {
        let embed = type == outerType;
        context = embed ? 0 : 1;
        for (let sJ = sI - 3; sJ >= 0; sJ -= 3) {
          let cur = BracketStack[sJ + 2];
          if (cur & 2)
            break;
          if (embed) {
            BracketStack[sJ + 2] |= 2;
          } else {
            if (cur & 4)
              break;
            BracketStack[sJ + 2] |= 4;
          }
        }
      }
    }
  }
}
function processNeutrals(rFrom, rTo, isolates, outerType) {
  for (let iI = 0, prev = outerType; iI <= isolates.length; iI++) {
    let from = iI ? isolates[iI - 1].to : rFrom, to = iI < isolates.length ? isolates[iI].from : rTo;
    for (let i = from; i < to; ) {
      let type = types[i];
      if (type == 256) {
        let end = i + 1;
        for (; ; ) {
          if (end == to) {
            if (iI == isolates.length)
              break;
            end = isolates[iI++].to;
            to = iI < isolates.length ? isolates[iI].from : rTo;
          } else if (types[end] == 256) {
            end++;
          } else {
            break;
          }
        }
        let beforeL = prev == 1;
        let afterL = (end < rTo ? types[end] : outerType) == 1;
        let replace = beforeL == afterL ? beforeL ? 1 : 2 : outerType;
        for (let j = end, jI = iI, fromJ = jI ? isolates[jI - 1].to : rFrom; j > i; ) {
          if (j == fromJ) {
            j = isolates[--jI].from;
            fromJ = jI ? isolates[jI - 1].to : rFrom;
          }
          types[--j] = replace;
        }
        i = end;
      } else {
        prev = type;
        i++;
      }
    }
  }
}
function emitSpans(line, from, to, level, baseLevel, isolates, order) {
  let ourType = level % 2 ? 2 : 1;
  if (level % 2 == baseLevel % 2) {
    for (let iCh = from, iI = 0; iCh < to; ) {
      let sameDir = true, isNum = false;
      if (iI == isolates.length || iCh < isolates[iI].from) {
        let next = types[iCh];
        if (next != ourType) {
          sameDir = false;
          isNum = next == 16;
        }
      }
      let recurse = !sameDir && ourType == 1 ? [] : null;
      let localLevel = sameDir ? level : level + 1;
      let iScan = iCh;
      run: for (; ; ) {
        if (iI < isolates.length && iScan == isolates[iI].from) {
          if (isNum)
            break run;
          let iso = isolates[iI];
          if (!sameDir)
            for (let upto = iso.to, jI = iI + 1; ; ) {
              if (upto == to)
                break run;
              if (jI < isolates.length && isolates[jI].from == upto)
                upto = isolates[jI++].to;
              else if (types[upto] == ourType)
                break run;
              else
                break;
            }
          iI++;
          if (recurse) {
            recurse.push(iso);
          } else {
            if (iso.from > iCh)
              order.push(new BidiSpan(iCh, iso.from, localLevel));
            let dirSwap = iso.ltr != !(localLevel % 2);
            computeSectionOrder(line, dirSwap ? level + 1 : level, baseLevel, iso.inner, iso.from, iso.to, order);
            iCh = iso.to;
          }
          iScan = iso.to;
        } else if (iScan == to || (sameDir ? types[iScan] != ourType : types[iScan] == ourType)) {
          break;
        } else {
          iScan++;
        }
      }
      if (recurse)
        emitSpans(line, iCh, iScan, level + 1, baseLevel, recurse, order);
      else if (iCh < iScan)
        order.push(new BidiSpan(iCh, iScan, localLevel));
      iCh = iScan;
    }
  } else {
    for (let iCh = to, iI = isolates.length; iCh > from; ) {
      let sameDir = true, isNum = false;
      if (!iI || iCh > isolates[iI - 1].to) {
        let next = types[iCh - 1];
        if (next != ourType) {
          sameDir = false;
          isNum = next == 16;
        }
      }
      let recurse = !sameDir && ourType == 1 ? [] : null;
      let localLevel = sameDir ? level : level + 1;
      let iScan = iCh;
      run: for (; ; ) {
        if (iI && iScan == isolates[iI - 1].to) {
          if (isNum)
            break run;
          let iso = isolates[--iI];
          if (!sameDir)
            for (let upto = iso.from, jI = iI; ; ) {
              if (upto == from)
                break run;
              if (jI && isolates[jI - 1].to == upto)
                upto = isolates[--jI].from;
              else if (types[upto - 1] == ourType)
                break run;
              else
                break;
            }
          if (recurse) {
            recurse.push(iso);
          } else {
            if (iso.to < iCh)
              order.push(new BidiSpan(iso.to, iCh, localLevel));
            let dirSwap = iso.ltr != !(localLevel % 2);
            computeSectionOrder(line, dirSwap ? level + 1 : level, baseLevel, iso.inner, iso.from, iso.to, order);
            iCh = iso.from;
          }
          iScan = iso.from;
        } else if (iScan == from || (sameDir ? types[iScan - 1] != ourType : types[iScan - 1] == ourType)) {
          break;
        } else {
          iScan--;
        }
      }
      if (recurse)
        emitSpans(line, iScan, iCh, level + 1, baseLevel, recurse, order);
      else if (iScan < iCh)
        order.push(new BidiSpan(iScan, iCh, localLevel));
      iCh = iScan;
    }
  }
}
function computeSectionOrder(line, level, baseLevel, isolates, from, to, order) {
  let outerType = level % 2 ? 2 : 1;
  computeCharTypes(line, from, to, isolates, outerType);
  processBracketPairs(line, from, to, isolates, outerType);
  processNeutrals(from, to, isolates, outerType);
  emitSpans(line, from, to, level, baseLevel, isolates, order);
}
function computeOrder(line, ltr, isolates) {
  if (!line)
    return [new BidiSpan(0, 0, ltr ? 0 : 1)];
  if (ltr && !isolates.length && !BidiRE.test(line))
    return trivialOrder(line.length);
  if (isolates.length)
    while (line.length > types.length)
      types[types.length] = 256;
  let order = [], level = ltr ? 0 : 1;
  computeSectionOrder(line, level, level, isolates, 0, line.length, order);
  return order;
}
function trivialOrder(length) {
  return [new BidiSpan(0, length, 0)];
}
const cache = /* @__PURE__ */ (() => /* @__PURE__ */ new WeakMap())();
class TextblockMap {
  start;
  node;
  ltr;
  text;
  _order;
  config;
  sections;
  constructor(start, node, ltr, text, _order, config, sections) {
    this.start = start;
    this.node = node;
    this.ltr = ltr;
    this.text = text;
    this._order = _order;
    this.config = config;
    this.sections = sections;
  }
  get end() {
    return this.start + this.node.contentLength;
  }
  get order() {
    return this._order || (this._order = computeOrder(this.text, this.ltr, []));
  }
  static get(cx, start, node) {
    let cached = cache.get(node);
    if (cached && cached.config == cx.config)
      return cached.start == start ? cached : new TextblockMap(start, node, cached.ltr, cached.text, cached._order, cx.config, cached.sections);
    let result = TextblockMap.create(start, node, cx.config);
    cache.set(node, result);
    return result;
  }
  static create(start, node, config) {
    let text = "", sections = [], sectionPos = 0;
    let flush = (upto) => {
      if (upto > sectionPos)
        sections.push(upto - sectionPos << 2);
    };
    let scan = (node2, pos) => {
      for (let ch of node2.content) {
        if (ch.is(Leaf.Text)) {
          text += ch.param;
        } else if (ch.isLeaf || config.isAtom(ch.type)) {
          text += "￼";
          if (ch.length > 1) {
            flush(pos);
            sections.push(ch.length << 2 | 1);
            sectionPos = pos + ch.length;
          }
        } else {
          text += " ";
          scan(ch, pos + 1);
          text += " ";
        }
        pos += ch.length;
      }
    };
    scan(node, 0);
    flush(node.contentLength);
    return new TextblockMap(start, node, config.textblockLTR(node), text, null, config, sections);
  }
  toIndex(pos) {
    if (pos < this.start)
      return 0;
    let off = pos - this.start, idx = 0;
    for (let n of this.sections) {
      let len = n >> 2, flag = n & 3;
      if (flag == 0) {
        if (off <= len)
          return idx + off;
        off -= len;
        idx += len;
      } else if (flag == 1) {
        if (off < len)
          return idx;
        off -= len;
        idx++;
      } else {
        if (off > 0)
          off--;
      }
    }
    return idx;
  }
  fromIndex(index) {
    let off = this.start;
    for (let n of this.sections) {
      let len = n >> 2, flag = n & 3;
      if (flag == 0) {
        if (len > index)
          return off + index;
        index -= len;
      } else if (flag == 1) {
        if (!index)
          return off;
        index--;
      } else {
        if (!index)
          return off + (flag == 2 ? 1 : 0);
      }
      off += len;
    }
    return off;
  }
  moveVisually(start, side, forward) {
    if (!this.text.length)
      return null;
    let startIndex = this.toIndex(start), { order, ltr } = this, spanI;
    if (startIndex == 0 && side < 0) {
      if (!forward)
        return null;
      startIndex = order[spanI = 0].side(false, this.ltr);
    } else if (startIndex == this.text.length && side > 0) {
      if (forward)
        return null;
      startIndex = order[spanI = order.length - 1].side(true, this.ltr);
    } else {
      spanI = BidiSpan.find(order, startIndex, side);
    }
    let span = order[spanI], spanEnd = span.side(forward, ltr);
    if (startIndex == spanEnd) {
      let nextI = spanI += forward ? 1 : -1;
      if (nextI < 0 || nextI >= order.length)
        return null;
      span = order[spanI = nextI];
      startIndex = span.side(!forward, ltr);
      spanEnd = span.side(forward, ltr);
    }
    let nextIndex = findClusterBreak(this.text, startIndex, span.forward(forward, ltr));
    if (nextIndex == startIndex)
      return null;
    if (nextIndex < span.from || nextIndex > span.to)
      nextIndex = spanEnd;
    if (nextIndex == spanEnd) {
      let nextSpan = spanI == (forward ? order.length - 1 : 0) ? null : order[spanI + (forward ? 1 : -1)];
      if (!nextSpan)
        return forward ? { pos: this.start + this.node.contentLength, side: 1 } : { pos: this.start, side: -1 };
      if (nextSpan.level + (forward ? 0 : 1) < span.level)
        return {
          pos: this.fromIndex(nextSpan.side(!forward, this.ltr)),
          side: nextSpan.forward(forward, this.ltr) ? 1 : -1
        };
    }
    return { pos: this.fromIndex(nextIndex), side: nextIndex != spanEnd ? 1 : span.forward(forward, ltr) ? -1 : 1 };
  }
  moveLogically(start, forward) {
    let index = this.toIndex(start);
    let next = findClusterBreak(this.text, index, forward);
    return next == index ? null : { pos: this.fromIndex(next), side: 1 };
  }
}
class SelectionType {
  tag;
  cls;
  toJSON;
  fromJSON;
  constructor(tag, cls, toJSON, fromJSON) {
    this.tag = tag;
    this.cls = cls;
    this.toJSON = toJSON;
    this.fromJSON = fromJSON;
  }
}
class GardSelection {
  anchor;
  head;
  goalColumn;
  constructor(anchor, head, goalColumn) {
    this.anchor = anchor;
    this.head = head;
    this.goalColumn = goalColumn;
  }
  get from() {
    return Math.min(this.anchor, this.head);
  }
  get to() {
    return Math.max(this.anchor, this.head);
  }
  get empty() {
    return this.anchor == this.head;
  }
  get isCursor() {
    return this.empty && this instanceof GardSelection.Text;
  }
  get ranges() {
    return [this];
  }
  toSlice(doc2) {
    let slice;
    for (let range of this.ranges) {
      let cur = Slice.get(doc2, range.from, range.to);
      slice = slice ? slice.concat(cur) : cur;
    }
    return slice;
  }
  get headSide() {
    return this.head > this.anchor ? -1 : 1;
  }
  get anchorSide() {
    return this.anchor > this.head ? -1 : 1;
  }
  eqPos(other) {
    return this.anchor == other.anchor && this.head == other.head;
  }
  check(config, doc2) {
    if (!config.staticFacet(GardSelection.selectionType).some((t) => this instanceof t.cls))
      throw new RangeError("Unsupported selection type");
    if (this.from < 0 || this.to > doc2.length)
      throw new RangeError(`Selection out of document range`);
  }
  resolve(doc2) {
    return GardSelection.Resolved.create(doc2, this);
  }
  toJSON(state) {
    let type = state.facet(GardSelection.selectionType).find((tp) => this instanceof tp.cls);
    if (!type)
      throw new Error("Selection type not enabled in state given to GardSelection.toJSON");
    let result = type.toJSON(this);
    result.type = type.tag;
    return result;
  }
  static fromJSON(cx, json) {
    let { doc: doc2, config } = cx, tag = json.type;
    let types2 = config.staticFacet(GardSelection.selectionType);
    let type = types2.find((tp) => tp.tag == tag);
    if (!type)
      throw new Error(`Unknown selection type '${tag}' in GardSelection.fromJSON`);
    return type.fromJSON(doc2, json);
  }
  static cursor(pos, side, goalColumn) {
    return GardSelection.Text.createInner(pos, pos, side, true, goalColumn);
  }
  static near(cx, pos, side = 1, bias = 1) {
    let norm = findNormalAt(cx, pos, bias, side);
    return GardSelection.cursor(norm.pos, norm.side);
  }
  static range(anchor, head, headSide, goalColumn) {
    return GardSelection.Text.createInner(anchor, head ?? anchor, headSide, true, goalColumn);
  }
  static undirectionalRange(from, to) {
    return GardSelection.Text.createInner(from, to, 1, false);
  }
  static node(pos, node, goalColumn) {
    return GardSelection.Node.create(pos, node, goalColumn);
  }
  nextNormalCursor(cx, forward = true) {
    let found = scanNormalFrom(cx, this.head, this.headSide, forward);
    return found && GardSelection.cursor(found.pos, found.side);
  }
  skipWord(cx, forward = true) {
    let found = skipWord(cx, this.head, this.headSide, forward);
    return found && GardSelection.cursor(found.pos, found.side);
  }
  replaceWith(content) {
    if (!(content instanceof Slice) && !Array.isArray(content))
      content = [content];
    let changes = [];
    for (let { from, to } of this.ranges) {
      if (from == this.from && to == this.to)
        changes.push({ from, to, fit: content });
      else if (from != to)
        changes.push({ from, to });
    }
    return { merge: changes };
  }
  static atStart(cx, block) {
    return cursorAtStart(cx, block);
  }
  static atEnd(cx, block) {
    let found = block ? { pos: block.end, side: 1 } : cx.doc.inlineContent ? { pos: cx.doc.length, side: 1 } : findNormalAt(cx, cx.doc.length, -1, -1);
    return GardSelection.cursor(found.pos, found.side);
  }
}
GardSelection = /* @__PURE__ */ (function(GardSelection2) {
  function define(tag, cls, toJSON, fromJSON) {
    return GardSelection2.selectionType.of(new SelectionType(tag, cls, toJSON, fromJSON));
  }
  GardSelection2.define = define;
  class Text extends GardSelection2 {
    _headSide;
    directional;
    marks;
    constructor(anchor, head, _headSide, directional, goalColumn, marks) {
      super(anchor, head, goalColumn);
      this._headSide = _headSide;
      this.directional = directional;
      this.marks = marks;
    }
    static createInner(anchor, head, side, directional, goalColumn, marks) {
      return new Text(anchor, head, side ?? (head > anchor ? -1 : 1), directional, goalColumn, marks);
    }
    get headSide() {
      return this._headSide;
    }
    get anchorSide() {
      return this.anchor == this.head ? this._headSide : super.anchorSide;
    }
    static create(spec) {
      let { anchor, head = anchor } = spec;
      return Text.createInner(anchor, head, spec.headSide, spec.directional !== false, spec.goalColumn, spec.marks);
    }
    map(change, cx, assoc = -1) {
      let from, to;
      if (this.empty) {
        from = to = change.mapPos(this.from, assoc);
      } else {
        from = change.mapPos(this.from, 1);
        to = Math.max(from, change.mapPos(this.to, -1));
      }
      return Text.createInner(from, to, this.headSide, this.directional, this.goalColumn, this.marks);
    }
    eq(other) {
      return other instanceof Text && this.eqPos(other) && this.headSide == other.headSide && (this.marks == other.marks || !!(this.marks && other.marks && this.marks.length == other.marks.length && this.marks.every((p, i) => p.eq(other.marks[i]))));
    }
  }
  GardSelection2.Text = Text;
  (function(Text2) {
    Text2.type = new SelectionType("text", Text2, ((sel) => {
      let result = { anchor: sel.anchor };
      if (sel.headSide != (sel.head > sel.anchor ? -1 : 1))
        result.side = sel.headSide;
      if (!sel.empty)
        result.head = sel.head;
      if (sel.marks) {
        result.marks = {};
        for (let mark of sel.marks)
          result.marks[mark.name] = mark.value;
      }
      return result;
    }), ((doc2, json) => {
      if (!json || typeof json.anchor != "number")
        throw new ValidationError("Invalid JSON representation for GardSelection.Text");
      let anchor = json.anchor, head = typeof json.head == "number" ? json.head : anchor;
      let marks = json.marks ? doc2.schema.marksFromJSON(json.marks) : void 0;
      return Text2.createInner(anchor, head, json.side == 1 || json.side == -1 ? json.side : void 0, json.directional !== false, void 0, marks);
    }));
  })(Text = GardSelection2.Text || (GardSelection2.Text = {}));
  class Node2 extends GardSelection2 {
    node;
    constructor(from, to, node, goalColumn) {
      super(from, to, goalColumn);
      this.node = node;
    }
    static create(pos, node, goalColumn) {
      return new Node2(pos, pos + node.length, node, goalColumn);
    }
    map(change, cx, assoc = -1) {
      let newPos = change.mapPos(this.anchor, 1, "after");
      if (newPos == null)
        return GardSelection2.near(cx, change.mapPos(this.anchor, assoc), assoc);
      return Node2.create(newPos, cx.doc.nodeAt(newPos));
    }
    eq(other) {
      return other instanceof Node2 && other.anchor == this.anchor;
    }
  }
  GardSelection2.Node = Node2;
  (function(Node3) {
    Node3.type = new SelectionType("node", Node3, (sel) => ({ pos: sel.anchor }), (doc2, json) => {
      let node = json && typeof json.pos == "number" && doc2.nodeAt(json.pos);
      if (!node || node.isText || !node.type.isSelectable)
        throw new ValidationError("Invalid GardSelection.Node JSON representation");
      return Node3.create(json.pos, node);
    });
  })(Node2 = GardSelection2.Node || (GardSelection2.Node = {}));
  class Resolved {
    doc;
    selection;
    anchor;
    head;
    _ranges = null;
    constructor(doc2, selection) {
      this.doc = doc2;
      this.selection = selection;
      this.anchor = doc2.resolve(selection.anchor);
      this.head = selection.empty ? this.anchor : doc2.resolve(selection.head);
    }
    static create(doc2, selection) {
      return new Resolved(doc2, selection);
    }
    get from() {
      return this.anchor.pos < this.head.pos ? this.anchor : this.head;
    }
    get to() {
      return this.anchor.pos > this.head.pos ? this.anchor : this.head;
    }
    get ranges() {
      return this._ranges || (this._ranges = this.resolveRanges());
    }
    resolveRanges() {
      return this.selection.ranges.map(({ from, to }) => ({ from: this.doc.resolve(from), to: this.doc.resolve(to) }));
    }
    get activeMarks() {
      return this.selection instanceof GardSelection2.Text && this.selection.marks || this.from.marks(this.to);
    }
  }
  GardSelection2.Resolved = Resolved;
  return GardSelection2;
})(GardSelection);
function cursorAtStart(cx, block) {
  let found = block ? { pos: block.start, side: -1 } : cx.doc.inlineContent ? { pos: 0, side: -1 } : findNormalAt(cx, 0, 1, 1);
  return GardSelection.cursor(found.pos, found.side);
}
function isBarrier(cx, node) {
  if (node.isLeaf)
    return node.isBlock;
  let override = node.type.spec.cursorBarrier;
  if (override != null)
    return override;
  return node.isBlock && (node.type.isolating || node.type.preserveWhitespace || cx.config.isAtom(node.type));
}
function scanNormalFrom(cx, from, side, forward) {
  let pos = cx.doc.resolve(from), pastBarrier = false;
  if (pos.parent.node.inlineContent) {
    let block = pos.textblockParent;
    let map = TextblockMap.get(cx, block.start, block.node);
    let next = cx.config.visualCursorMotion ? map.moveVisually(pos.pos, side, forward) : map.moveLogically(pos.pos, forward);
    if (next != null)
      return next;
    if (!block.parent)
      return null;
    pos = Pos.create(block.parent, forward ? block.after : block.before, block.index + (forward ? 1 : 0), 0);
    pastBarrier = isBarrier(cx, block.node);
  } else {
    pastBarrier = !pos.parent.parent && pos.index == (forward ? 0 : pos.parent.content.length);
    for (let { parent: { node }, index } = pos; !pastBarrier && (forward ? index : index < node.content.length); ) {
      let next = node.content[forward ? index - 1 : index];
      if (isBarrier(cx, next))
        pastBarrier = true;
      if (next.isLeaf) {
        index += forward ? 1 : -1;
      } else {
        if (next.inlineContent)
          break;
        node = next;
        index = forward ? next.content.length : 0;
      }
    }
  }
  let bottom = pos.pos, step = forward ? 1 : -1;
  for (let { parent, index } = pos, p = pos.pos; ; ) {
    let { node, parent: next } = parent;
    if (node.inlineContent)
      return { pos: p, side: forward ? -1 : 1 };
    if (index == (forward ? node.content.length : 0)) {
      let barrier = !next || isBarrier(cx, node);
      if (bottom != from && pastBarrier && barrier)
        return { pos: bottom, side: forward ? -1 : 1 };
      if (!next)
        return null;
      index = parent.index + (forward ? 1 : 0);
      parent = next;
      p += step;
      bottom = p;
      if (barrier)
        pastBarrier = true;
    } else {
      let nextNode = node.content[index - (forward ? 0 : 1)];
      let barrier = isBarrier(cx, nextNode);
      if (pastBarrier && bottom != from && barrier)
        return { pos: bottom, side: forward ? -1 : 1 };
      if (nextNode.isLeaf || cx.config.isAtom(nextNode.type)) {
        index += step;
        p += nextNode.length * step;
      } else {
        if (!forward)
          index--;
        parent = Pos.Plot.create(parent, nextNode, forward ? p : p - nextNode.length, index);
        p += step;
        index = forward ? 0 : nextNode.content.length;
      }
      if (barrier) {
        pastBarrier = true;
        bottom = p;
      }
    }
  }
}
function findNormalAt(cx, pos, bias, defaultSide) {
  let res = cx.doc.resolve(pos), lowest = pos;
  if (res.inText) {
    let text = res.parent.content[res.index].tag.param;
    let off = bias > 0 ? findClusterBreak(text, res.inText - 1) : findClusterBreak(text, res.inText + 1, false);
    pos += off - res.inText;
    if (off > 0 && off < text.length)
      return { pos, side: defaultSide };
    res = Pos.create(res.parent, pos, res.index + (off ? 1 : 0), 0);
  }
  for (let pass = 0; pass < 2; pass++) {
    let dir = !pass ? bias : -bias, { parent, index } = res, curPos = pos;
    for (; ; ) {
      if (parent.node.inlineContent)
        return { pos: curPos, side: defaultSide };
      if (index == (dir > 0 ? parent.content.length : 0)) {
        if (isBarrier(cx, parent.node) || !parent.parent)
          break;
        lowest = curPos = curPos + dir;
        index = parent.index + (dir > 0 ? 1 : 0);
        parent = parent.parent;
      } else {
        let nextIndex = index + (dir > 0 ? 0 : -1), next = parent.content[nextIndex];
        if (next.isLeaf || isBarrier(cx, next))
          break;
        if (!parent.node.inlineContent && next.inlineContent)
          return { pos: curPos + dir, side: -dir };
        parent = Pos.Plot.create(parent, next, curPos, nextIndex);
        index = dir > 0 ? 0 : next.content.length;
        curPos += dir;
      }
    }
  }
  return { pos: lowest, side: defaultSide };
}
function skipWord(cx, start, side, forward) {
  let last = null;
  let block = null;
  for (let pos = start, visually = cx.config.visualCursorMotion; ; ) {
    if (pos < 0 || pos > cx.doc.length)
      return last;
    if (block && (pos < block.start || pos > block.end)) {
      block = null;
      side = forward ? -1 : 1;
    }
    if (!block) {
      let textblock = cx.doc.resolve(pos).textblockParent;
      block = textblock && TextblockMap.get(cx, textblock.start, textblock.node);
    }
    if (!block) {
      let next = scanNormalFrom(cx, pos, side, forward);
      if (!next)
        return last;
      ({ pos, side } = next);
    } else if (visually) {
      let index = block.toIndex(pos);
      let spanI = BidiSpan.find(block.order, index, side), span = block.order[spanI];
      if (forward && index == span.side(true, block.ltr)) {
        if (spanI == block.order.length - 1) {
          pos = block.end + 1;
          continue;
        }
        span = block.order[++spanI];
        pos = block.fromIndex(span.side(false, block.ltr));
      } else if (!forward && index == span.side(false, block.ltr)) {
        if (!spanI) {
          pos = block.start - 1;
          continue;
        }
        span = block.order[--spanI];
        pos = block.fromIndex(span.side(true, block.ltr));
      }
      let dir = span.ltr == block.ltr == forward ? 1 : -1;
      let group = groupAt(block, pos, dir);
      if (!group) {
        pos = forward ? block.end + 1 : block.start - 1;
      } else {
        let end = dir < 0 ? Math.max(block.fromIndex(span.from), group.from) : Math.min(block.fromIndex(span.to), group.to);
        pos = end;
        side = -dir;
        last = { pos, side };
        if (group.type == "word")
          return last;
      }
    } else {
      let group = groupAt(block, pos, forward ? 1 : -1);
      if (!group) {
        pos = forward ? block.end + 1 : block.start - 1;
      } else {
        pos = forward ? group.to : group.from;
        side = forward ? -1 : 1;
        last = { pos, side };
        if (group.type == "word")
          return last;
      }
    }
  }
}
function charType(ch) {
  return ch == "￼" ? null : /\s/.test(ch) ? "space" : new RegExp("\\p{L}|\\p{N}", "u").test(ch) ? "word" : "other";
}
function groupAt(block, pos, bias) {
  let index = block.toIndex(pos);
  let typeBefore = index == 0 ? null : charType(block.text[index - 1]);
  let typeAfter = index == block.text.length ? null : charType(block.text[index]);
  let type;
  if (typeBefore == typeAfter || bias < 0) {
    type = typeBefore;
  } else if (bias > 0) {
    type = typeAfter;
  } else {
    type = typeBefore == "word" || typeAfter == "word" ? "word" : !typeBefore ? typeAfter : !typeAfter ? typeBefore : "other";
  }
  if (!type)
    return null;
  if (type != "space" && Intl.Segmenter) {
    let before = /[^\s\ufffc]*$/.exec(block.text.slice(0, index));
    let after = /^[^\s\ufffc]*/.exec(block.text.slice(index));
    let base = pos - before[0].length;
    let segments = new Intl.Segmenter(void 0, { granularity: "word" }).segment(before[0] + after[0]);
    for (let seg of segments)
      if (seg.isWordLike) {
        let from = seg.index + base, to = from + seg.segment.length;
        if (to >= pos && from <= pos && (!bias || (bias < 0 ? from < pos : to > pos)))
          return { from, to, type: "word" };
      }
  }
  let startI = index, endI = index;
  while (startI > 0 && charType(block.text[startI - 1]) == type)
    startI--;
  while (endI < block.text.length && charType(block.text[endI]) == type)
    endI++;
  return startI < endI ? { from: pos - (index - startI), to: pos + (endI - index), type } : null;
}
function debugString(value) {
  let tp = typeof value;
  if (tp == "string")
    return JSON.stringify(value);
  if (tp == "function")
    return /.*?\)/.exec(value.toString())?.[0] || value;
  if (Array.isArray(value))
    return `[${value.map(debugString)}]`;
  return value;
}
class Transaction {
  startState;
  changes;
  selection;
  effects;
  annotations;
  scrollIntoView;
  _state = null;
  constructor(startState, changes, selection, effects, annotations, scrollIntoView2) {
    this.startState = startState;
    this.changes = changes;
    this.selection = selection;
    this.effects = effects;
    this.annotations = annotations;
    this.scrollIntoView = scrollIntoView2;
    if (!annotations.some((a) => a.type == Transaction.time))
      this.annotations = annotations.concat(Transaction.time.of(Date.now()));
    this.newDoc = this.changes.apply(this.startState.doc);
    this.newSelection = selection || startState.selection.map(changes, { doc: this.newDoc, config: this.startState.config });
    this.newSelection.check(startState.config, this.newDoc);
  }
  newSelection;
  newDoc;
  static create(startState, spec) {
    return new Transaction(startState, spec.changes, spec.selection, spec.effects, spec.annotations, spec.scrollIntoView);
  }
  get state() {
    if (!this._state)
      this.startState.applyTransaction(this);
    return this._state;
  }
  annotation(type) {
    for (let ann of this.annotations)
      if (ann.type == type)
        return ann.value;
    return void 0;
  }
  get docChanged() {
    return !this.changes.empty;
  }
  get reconfigured() {
    return this.startState.config != this.state.config;
  }
  isUserEvent(event) {
    let e = this.annotation(Transaction.userEvent);
    return !!(e && (e == event || e.length > event.length && e.startsWith(event) && e[event.length] == "."));
  }
}
Transaction = /* @__PURE__ */ (function(Transaction2) {
  function merge(state, a, b) {
    let rA = resolveTransactionInner(state, null, a);
    return mergeTransaction(state, rA, resolveTransactionInner(state, rA.changes, b));
  }
  Transaction2.merge = merge;
  function append(tr) {
    let result = [tr], top2 = tr.state;
    let appenders = tr.startState.facet(Transaction2.appender);
    if (!appenders.length)
      return result;
    for (let seen = appenders.map(() => 0); ; ) {
      let done = true;
      for (let i = 0; i < appenders.length; i++) {
        let from = seen[i];
        if (from < result.length) {
          let add = appenders[i](from ? result.slice(from) : result, top2);
          if (add) {
            let tr2 = top2.update(Transaction2.merge(top2, add, { annotations: Transaction2.appended.of(true) }));
            result.push(tr2);
            top2 = tr2.state;
            done = false;
          }
          seen[i] = result.length;
        }
      }
      if (done)
        return result;
    }
  }
  Transaction2.append = append;
  class Annotation {
    type;
    value;
    constructor(type, value) {
      this.type = type;
      this.value = value;
    }
    static define(name) {
      return Transaction2.Annotation.Type.new(name || null);
    }
    toString() {
      return `${this.type}(${debugString(this.value)})`;
    }
  }
  Transaction2.Annotation = Annotation;
  (function(Annotation2) {
    class Type {
      name;
      constructor(name) {
        this.name = name;
      }
      static new(name) {
        return new Type(name);
      }
      of(value) {
        return new Transaction2.Annotation(this, value);
      }
      toString() {
        return "Annotation" + (this.name ? ":" + this.name : "");
      }
    }
    Annotation2.Type = Type;
  })(Annotation = Transaction2.Annotation || (Transaction2.Annotation = {}));
  Transaction2.time = Transaction2.Annotation.define("time");
  Transaction2.userEvent = Annotation.define("userEvent");
  Transaction2.addToHistory = Annotation.define("addToHistory");
  Transaction2.remote = Annotation.define("remote");
  Transaction2.appended = Annotation.define("appended");
  class Effect {
    type;
    value;
    constructor(type, value) {
      this.type = type;
      this.value = value;
    }
    map(mapping) {
      let mapped = this.type.map(this.value, mapping);
      return mapped === void 0 ? void 0 : mapped == this.value ? this : new Transaction2.Effect(this.type, mapped);
    }
    is(type) {
      return this.type == type;
    }
    static define(spec = {}) {
      return Effect.Type.new(spec.map || ((v) => v), spec.name || null);
    }
    toString() {
      return `${this.type}(${debugString(this.value)})`;
    }
  }
  Transaction2.Effect = Effect;
  (function(Effect2) {
    function mapEffects(effects, mapping) {
      if (!effects.length)
        return effects;
      let result = [];
      for (let effect of effects) {
        let mapped = effect.map(mapping);
        if (mapped)
          result.push(mapped);
      }
      return result;
    }
    Effect2.mapEffects = mapEffects;
    class Type {
      map;
      name;
      constructor(map, name) {
        this.map = map;
        this.name = name;
      }
      static new(map, name) {
        return new Type(map, name);
      }
      of(value) {
        return new Transaction2.Effect(this, value);
      }
      toString() {
        return "Effect" + (this.name ? ":" + this.name : "");
      }
    }
    Effect2.Type = Type;
  })(Effect = Transaction2.Effect || (Transaction2.Effect = {}));
  return Transaction2;
})(Transaction);
function selCx(config, doc2, changes) {
  let newDoc;
  return { get doc() {
    return newDoc || (newDoc = changes.apply(doc2));
  }, config };
}
function mergeTransaction(state, a, b) {
  let changes = a.changes.compose(b.changes);
  return {
    changes,
    selection: b.selection || a.selection && a.selection.map(b.changes, selCx(state.config, state.doc, changes)),
    effects: Transaction.Effect.mapEffects(a.effects, b.changes).concat(b.effects),
    annotations: a.annotations.length ? a.annotations.concat(b.annotations) : b.annotations,
    scrollIntoView: a.scrollIntoView || b.scrollIntoView
  };
}
function resolveTransactionInner(state, after, spec) {
  let { changes, sequential } = spec;
  if (after && after.empty)
    after = null;
  let doc2 = after && sequential ? after.apply(state.doc) : state.doc;
  if (!(changes instanceof ChangeSet))
    changes = ChangeSet.create(doc2, changes || []);
  let effects = asArray(spec.effects), annotations = asArray(spec.annotations);
  if (spec.userEvent)
    annotations = annotations.concat(Transaction.userEvent.of(spec.userEvent));
  let selection = !spec.selection ? void 0 : spec.selection instanceof GardSelection ? spec.selection : typeof spec.selection == "function" ? spec.selection({ doc: changes.apply(doc2), config: state.config }, changes) ?? void 0 : GardSelection.Text.create(spec.selection);
  if (after && !sequential) {
    if (selection) {
      let { a, b } = ChangeSet.transform(state.doc, after, changes);
      selection = selection.map(a, selCx(state.config, doc2, a));
      changes = b;
    } else {
      changes = changes.transform(state.doc, after);
    }
    effects = Transaction.Effect.mapEffects(effects, after);
  }
  return { changes, selection, effects, annotations, scrollIntoView: !!spec.scrollIntoView };
}
function resolveTransaction(state, spec) {
  let s = resolveTransactionInner(state, null, spec);
  let extenders = state.facet(Transaction.extender), tr = Transaction.create(state, s);
  for (let i = extenders.length - 1; i >= 0; i--) {
    let extension = extenders[i](tr);
    if (extension) {
      s = mergeTransaction(state, s, resolveTransactionInner(state, tr.changes, extension));
      tr = Transaction.create(state, s);
    }
  }
  return tr;
}
const none$1$1 = [];
function asArray(value) {
  return value == null ? none$1$1 : Array.isArray(value) ? value : [value];
}
let policy = null;
function trustedHTML(html) {
  let trustedTypes = typeof window == "object" && window.trustedTypes;
  if (!trustedTypes)
    return html;
  if (!policy) {
    if (policy = trustedTypes.defaultPolicy)
      try {
        return policy.createHTML(html);
      } catch {
      }
    policy = trustedTypes.createPolicy("WordgardParser", { createHTML: (s) => s });
  }
  return policy.createHTML(html);
}
function readHTML$1(html) {
  if (typeof document != "object" || !document.implementation)
    throw new Error("Trying to parse an HTML string in a non-browser context.");
  let detachedDoc2 = document.implementation.createHTMLDocument("title");
  let elt = detachedDoc2.createElement("div");
  elt.innerHTML = trustedHTML(html);
  return elt;
}
let nextID = 0;
const none$2 = [];
function readDoc(schema, config, doc2) {
  if (!doc2)
    return schema.doc(schema.docTag.type.canBeEmpty ? [] : [
      schema.createAndFill(schema.defaultContentTag(schema.docTag.type))
    ]);
  if (doc2 instanceof Plot.Doc)
    return doc2.schema == schema ? doc2 : schema.doc(doc2.content);
  if (typeof doc2 == "function")
    return doc2(schema);
  if (typeof doc2 == "string")
    doc2 = readHTML$1(doc2);
  let { nodeType } = doc2;
  if (nodeType === 1 || nodeType === 11)
    return parse(schema, doc2, {
      ruleSet: getParseRules(config, schema)
    });
  return schema.docFromJSON(doc2);
}
class GardState {
  config;
  _doc;
  _selection;
  values;
  status;
  computeSlot;
  resolvedSel = null;
  trackAccess = null;
  static create(spec) {
    let config = spec.config instanceof GardState.Configuration ? spec.config : GardState.Configuration.resolve(spec.config || [], /* @__PURE__ */ new Map());
    let schema = config.schema;
    if (!schema) {
      if (spec.doc instanceof Plot.Doc)
        schema = spec.doc.schema;
      else
        throw new SchemaError(`No document plot provided, unable to create schema`);
    }
    let doc2 = readDoc(schema, config, spec.doc);
    let selection = !spec.selection ? cursorAtStart({ doc: doc2, config }) : typeof spec.selection == "function" ? spec.selection({ doc: doc2, config }) : spec.selection instanceof GardSelection ? spec.selection : GardSelection.Text.create(spec.selection);
    return GardState.fromConfig(config, doc2, selection);
  }
  constructor(config, _doc, _selection, values, computeSlot, tr) {
    this.config = config;
    this._doc = _doc;
    this._selection = _selection;
    this.values = values;
    this.status = config.statusTemplate.slice();
    this.computeSlot = computeSlot;
    if (tr)
      tr._state = this;
    for (let i = 0; i < this.config.dynamicSlots.length; i++)
      ensureAddr(this, i << 1);
    this.computeSlot = null;
  }
  get doc() {
    if (this.trackAccess)
      addValue(this.trackAccess, "doc");
    return this._doc;
  }
  get schema() {
    if (this.trackAccess)
      addValue(this.trackAccess, "schema");
    return this._doc.schema;
  }
  get selection() {
    if (this.trackAccess)
      addValue(this.trackAccess, "selection");
    return this._selection;
  }
  get sel() {
    return this.resolvedSel || (this.resolvedSel = this.selection.resolve(this.doc));
  }
  field(field, require2 = true) {
    let addr = this.config.address[field.id];
    if (addr == null) {
      if (require2)
        throw new RangeError("Field is not present in this state");
      return field instanceof GardState.Field ? void 0 : field.value(this);
    }
    let track = this.trackAccess;
    if (track) {
      addValue(track, field);
      track = null;
    }
    ensureAddr(this, addr);
    if (track)
      this.trackAccess = track;
    return getAddr(this, addr);
  }
  facet(facet) {
    if (this.trackAccess)
      addValue(this.trackAccess, facet);
    let addr = this.config.address[facet.id];
    if (addr == null)
      return facet.default;
    ensureAddr(this, addr);
    return getAddr(this, addr);
  }
  update(spec) {
    return resolveTransaction(this, spec);
  }
  applyTransaction(tr) {
    let conf = this.config, { base, compartments } = conf;
    for (let effect of tr.effects) {
      if (effect.is(GardState.Compartment.reconfigureCompartment)) {
        if (conf) {
          compartments = /* @__PURE__ */ new Map();
          conf.compartments.forEach((val, key) => compartments.set(key, val));
          conf = null;
        }
        compartments.set(effect.value.compartment, effect.value.extension);
      } else if (effect.is(GardState.reconfigure)) {
        conf = null;
        base = effect.value;
      } else if (effect.is(GardState.appendConfig)) {
        conf = null;
        base = asArray(base).concat(effect.value);
      }
    }
    let startValues, doc2 = tr.newDoc;
    if (!conf) {
      conf = GardState.Configuration.resolve(base, compartments, this);
      let intermediateState = new GardState(conf, this.doc, this.selection, conf.dynamicSlots.map(() => null), (state, slot) => slot.reconfigure(state, this), null);
      startValues = intermediateState.values;
      if (conf.staticFacet(GardState.schemaElement) != this.facet(GardState.schemaElement)) {
        let schema = conf.schema;
        if (schema)
          doc2 = schema.doc(doc2.content);
      }
    } else {
      startValues = tr.startState.values.slice();
    }
    new GardState(conf, doc2, tr.newSelection, startValues, (state, slot) => slot.update(state, tr), tr);
  }
  recordAccess(slots, f) {
    let prev = this.trackAccess;
    this.trackAccess = slots;
    let result = f(this);
    this.trackAccess = prev;
    return result;
  }
  textblockMap(node) {
    return TextblockMap.get(this, node.start, node.node);
  }
  toJSON(fields) {
    let result = {
      doc: this.doc.toJSON(),
      selection: this.selection.toJSON(this)
    };
    if (fields)
      for (let prop in fields) {
        let value = fields[prop];
        if (value instanceof GardState.Field && this.config.address[value.id] != null)
          result[prop] = value.spec.toJSON(this.field(fields[prop]), this);
      }
    return result;
  }
  static fromJSON(json, extensions, fields) {
    if (!json)
      throw new ValidationError("Invalid JSON representation for GardState");
    let fieldInit = [];
    if (fields)
      for (let prop in fields) {
        if (Object.prototype.hasOwnProperty.call(json, prop)) {
          let field = fields[prop], value = json[prop];
          fieldInit.push(field.init((state) => field.spec.fromJSON(value, state)));
        }
      }
    let config = GardState.Configuration.create([extensions, fieldInit]);
    let schema = config.schema;
    if (!schema)
      throw new SchemaError("No document plot provided to GardState.fromJSON");
    let doc2 = schema.docFromJSON(json.doc);
    return GardState.fromConfig(config, doc2, GardSelection.fromJSON({ config, doc: doc2 }, json.selection));
  }
  static fromConfig(config, doc2, selection) {
    selection.check(config, doc2);
    return new GardState(config, doc2, selection, config.dynamicSlots.map(() => null), (state, slot) => slot.create(state), null);
  }
  get readOnly() {
    return this.facet(GardState.readOnly);
  }
  get textLTR() {
    return this.config.textLTR;
  }
  textblockLTR(plot) {
    return this.config.textblockLTR(plot);
  }
  isAtom(type) {
    return this.config.isAtom(type);
  }
  wordAt(pos, bias) {
    let group = this.groupAt(pos, bias);
    return group && group.type == "word" ? group : null;
  }
  groupAt(pos, bias = 0) {
    let block = this.doc.resolve(pos).textblockParent;
    return block && groupAt(this.textblockMap(block), pos, bias);
  }
  get parseRules() {
    return this.field(parseRules, false);
  }
  static reconfigure = /* @__PURE__ */ Transaction.Effect.define({ name: "reconfigure" });
  static appendConfig = /* @__PURE__ */ Transaction.Effect.define({ name: "appendConfig" });
}
GardState = /* @__PURE__ */ (function(GardState2) {
  class Field {
    id;
    createF;
    updateF;
    compareF;
    spec;
    provides = void 0;
    constructor(id, createF, updateF, compareF, spec) {
      this.id = id;
      this.createF = createF;
      this.updateF = updateF;
      this.compareF = compareF;
      this.spec = spec;
      this.name = spec.name || null;
    }
    static define(config) {
      let field = new Field(nextID++, config.create, config.update, config.compare || ((a, b) => a === b), config);
      if (config.provide)
        field.provides = config.provide(field);
      return field;
    }
    name;
    create(state) {
      let init = state.facet(initField).find((i) => i.field == this);
      return (init?.create || this.createF)(state);
    }
    slot(addresses) {
      let idx = addresses[this.id] >> 1;
      return {
        create: (state) => {
          state.values[idx] = this.create(state);
          return 1;
        },
        update: (state, tr) => {
          let oldVal = state.values[idx];
          let value = this.updateF(oldVal, tr);
          if (this.compareF(oldVal, value))
            return 0;
          state.values[idx] = value;
          return 1;
        },
        reconfigure: (state, oldState) => {
          if (oldState.config.address[this.id] != null) {
            state.values[idx] = oldState.field(this);
            return 0;
          }
          state.values[idx] = this.create(state);
          return 1;
        }
      };
    }
    get extension() {
      return this;
    }
    init(create) {
      return [this, initField.of({ field: this, create })];
    }
    toString() {
      return "Field" + (this.name ? ":" + this.name : "");
    }
  }
  GardState2.Field = Field;
  (function(Field2) {
    class Derived {
      value;
      compareF;
      name;
      id = nextID++;
      dependencies = [];
      constructor(value, compareF, name) {
        this.value = value;
        this.compareF = compareF;
        this.name = name;
      }
      static define(compute, spec = {}) {
        return new Derived(compute, spec.compare || ((a, b) => a === b), spec.name || null);
      }
      get extension() {
        return this;
      }
      slot(addresses) {
        let idx = addresses[this.id] >> 1;
        let depSet = new DependencySet();
        return {
          create: (state) => {
            state.values[idx] = state.recordAccess(this.dependencies, this.value);
            return 1;
          },
          update: (state, tr) => {
            depSet.update(this.dependencies, addresses);
            if (depSet.doc && tr.docChanged || depSet.sel && (tr.docChanged || tr.selection) || depSet.schema && tr.startState.schema != state.schema || ensureAll(state, depSet.addrs)) {
              let newVal = state.recordAccess(this.dependencies, this.value);
              if (!this.compareF(newVal, state.values[idx])) {
                state.values[idx] = newVal;
                return 1;
              }
            }
            return 0;
          },
          reconfigure: (state, oldState) => {
            let newVal, oldAddr = oldState.config.address[this.id];
            if (oldAddr != null) {
              let oldVal = getAddr(oldState, oldAddr);
              if (this.dependencies.every((dep) => {
                return dep instanceof GardState2.Facet ? oldState.facet(dep) === state.facet(dep) : dep instanceof GardState2.Field ? oldState.field(dep, false) == state.field(dep, false) : true;
              }) || this.compareF(newVal = state.recordAccess(this.dependencies, this.value), oldVal)) {
                state.values[idx] = oldVal;
                return 0;
              }
            } else {
              newVal = state.recordAccess(this.dependencies, this.value);
            }
            state.values[idx] = newVal;
            return 1;
          }
        };
      }
      toString() {
        return "Field.Derived" + (this.name ? ":" + this.name : "");
      }
    }
    Field2.Derived = Derived;
  })(Field = GardState2.Field || (GardState2.Field = {}));
  class Facet {
    combine;
    compareInput;
    compare;
    isStatic;
    name;
    id = nextID++;
    default;
    extensions;
    constructor(combine, compareInput, compare, isStatic, enables, name) {
      this.combine = combine;
      this.compareInput = compareInput;
      this.compare = compare;
      this.isStatic = isStatic;
      this.name = name;
      this.default = combine(none$2);
      this.extensions = typeof enables == "function" ? enables(this) : enables;
    }
    get reader() {
      return this;
    }
    static define(config = {}) {
      return new GardState2.Facet(config.combine || ((a) => a), config.compareInput || ((a, b) => a === b), config.compare || (!config.combine ? sameArray : (a, b) => a === b), !!config.static, config.enables, config.name || null);
    }
    of(value) {
      return new FacetProvider(this, nextID++, 1, value);
    }
    derive(get) {
      if (this.isStatic)
        throw new Error("Can't derive a static facet");
      let field = Field.Derived.define(get, { compare: this.compareInput });
      return [field, new FacetProvider(this, field.id, 0, null)];
    }
    deriveN(get) {
      if (this.isStatic)
        throw new Error("Can't derive a static facet");
      let field = Field.Derived.define(get, { compare: (a, b) => compareArray(a, b, this.compareInput) });
      return [field, new FacetProvider(this, field.id, 2, null)];
    }
    from(field, get) {
      if (this.isStatic)
        throw new Error("Can't derive a static facet");
      if (!get)
        return new FacetProvider(this, field.id, 0, null);
      return this.derive((s) => get(s.field(field)));
    }
    tag;
    toString() {
      return "Facet" + (this.name ? ":" + this.name : "");
    }
  }
  GardState2.Facet = Facet;
  (function(Facet2) {
    function combineConfig(configs, defaults, combine = {}) {
      let result = {};
      for (let config of configs)
        for (let key of Object.keys(config)) {
          let value = config[key], current = result[key];
          if (current === void 0)
            result[key] = value;
          else if (current === value || value === void 0) ;
          else if (Object.hasOwnProperty.call(combine, key))
            result[key] = combine[key](current, value);
          else
            throw new Error("Config merge conflict for field " + key);
        }
      for (let key in defaults)
        if (result[key] === void 0)
          result[key] = defaults[key];
      return result;
    }
    Facet2.combineConfig = combineConfig;
  })(Facet = GardState2.Facet || (GardState2.Facet = {}));
  class Configuration {
    base;
    compartments;
    dynamicSlots;
    address;
    staticValues;
    facets;
    statusTemplate = [];
    constructor(base, compartments, dynamicSlots, address, staticValues, facets) {
      this.base = base;
      this.compartments = compartments;
      this.dynamicSlots = dynamicSlots;
      this.address = address;
      this.staticValues = staticValues;
      this.facets = facets;
      while (this.statusTemplate.length < dynamicSlots.length)
        this.statusTemplate.push(0);
    }
    staticFacet(facet) {
      if (!facet.isStatic)
        throw new Error("Only static facets can be accessed from a configuration");
      let addr = this.address[facet.id];
      return addr == null ? facet.default : this.staticValues[addr >> 1];
    }
    static resolve(base, compartments, oldState) {
      let fields = [];
      let facets = /* @__PURE__ */ Object.create(null);
      let newCompartments = /* @__PURE__ */ new Map();
      for (let ext of flatten(base, compartments, newCompartments)) {
        if (ext instanceof FacetProvider)
          (facets[ext.facet.id] || (facets[ext.facet.id] = [])).push(ext);
        else
          fields.push(ext);
      }
      let address = /* @__PURE__ */ Object.create(null);
      let staticValues = [];
      let dynamicSlots = [];
      for (let field of fields) {
        address[field.id] = dynamicSlots.length << 1;
        dynamicSlots.push((a) => field.slot(a));
      }
      let oldFacets = oldState?.config.facets;
      for (let id in facets) {
        let providers = facets[id], facet = providers[0].facet;
        let oldProviders = oldFacets && oldFacets[id] || none$2;
        if (providers.every((p) => p.flags & 1)) {
          address[facet.id] = staticValues.length << 1 | 1;
          if (sameArray(oldProviders, providers)) {
            staticValues.push(oldState.facet(facet));
          } else {
            let value = facet.combine(providers.map((p) => p.value));
            staticValues.push(oldState && facet.compare(value, oldState.facet(facet)) ? oldState.facet(facet) : value);
          }
        } else {
          for (let p of providers) {
            if (p.flags & 1) {
              address[p.id] = staticValues.length << 1 | 1;
              staticValues.push(p.value);
            }
          }
          address[facet.id] = dynamicSlots.length << 1;
          dynamicSlots.push((a) => dynamicFacetSlot(a, facet, providers));
        }
      }
      let dynamic = dynamicSlots.map((f) => f(address));
      return new GardState2.Configuration(base, newCompartments, dynamic, address, staticValues, facets);
    }
    static create(extensions) {
      return GardState2.Configuration.resolve(extensions, /* @__PURE__ */ new Map());
    }
    get schema() {
      let elts = this.staticFacet(GardState2.schemaElement);
      if (!elts.some((elt) => elt instanceof Plot.Type && elt.isDoc))
        return null;
      return Schema.define(elts);
    }
    get textLTR() {
      return this.staticFacet(GardState2.textLTR);
    }
    textblockLTR(plot) {
      for (let f of this.staticFacet(GardState2.textblockLTR)) {
        let result = f(plot);
        if (result != null)
          return result;
      }
      return this.textLTR;
    }
    get visualCursorMotion() {
      return this.staticFacet(GardState2.visualCursorMotion);
    }
    isAtom(type) {
      return type.isLeaf || (this.staticFacet(GardState2.isAtom).get(type) ?? type.isAtom);
    }
  }
  GardState2.Configuration = Configuration;
  function flatten(extension, compartments, newCompartments) {
    let result = [[], [], [], [], []];
    let seen = /* @__PURE__ */ new Map();
    function inner(ext, prec) {
      let known = seen.get(ext);
      if (known != null) {
        if (known <= prec)
          return;
        let found = result[known].indexOf(ext);
        if (found > -1)
          result[known].splice(found, 1);
        if (ext instanceof CompartmentInstance)
          newCompartments.delete(ext.compartment);
      }
      seen.set(ext, prec);
      if (Array.isArray(ext)) {
        for (let e of ext)
          inner(e, prec);
      } else if (ext instanceof CompartmentInstance) {
        if (newCompartments.has(ext.compartment))
          throw new RangeError(`Duplicate use of compartment in extensions`);
        let content = compartments.get(ext.compartment) || ext.inner;
        newCompartments.set(ext.compartment, content);
        inner(content, prec);
      } else if (ext instanceof PrecExtension) {
        inner(ext.inner, ext.prec);
      } else if (ext instanceof GardState2.Field) {
        result[prec].push(ext);
        if (ext.provides)
          inner(ext.provides, prec);
      } else if (ext instanceof GardState2.Field.Derived) {
        result[prec].push(ext);
      } else if (ext instanceof FacetProvider) {
        result[prec].push(ext);
        if (ext.facet.extensions)
          inner(ext.facet.extensions, 2);
      } else {
        let content = ext.extension;
        if (!content)
          throw new Error(`Unrecognized extension value in extension set (${ext}). This sometimes happens because multiple instances of wordgard/state are loaded, breaking instanceof checks.`);
        inner(content, prec);
      }
    }
    inner(extension, 2);
    return result.reduce((a, b) => a.concat(b));
  }
  GardState2.prec = {
    highest: mkPrec(0, "Highest"),
    high: mkPrec(1, "High"),
    default: mkPrec(2, "Default"),
    low: mkPrec(3, "Low"),
    lowest: mkPrec(4, "Lowest")
  };
  class Compartment {
    name;
    constructor(name) {
      this.name = name;
    }
    static define(name) {
      return new Compartment(name || null);
    }
    of(ext) {
      return new CompartmentInstance(this, ext);
    }
    reconfigure(content) {
      return GardState2.Compartment.reconfigureCompartment.of({ compartment: this, extension: content });
    }
    get(state) {
      return state.config.compartments.get(this);
    }
    static reconfigureCompartment = Transaction.Effect.define({ name: "reconfigureCompartment" });
    toString() {
      return "Compartment" + (this.name ? ":" + this.name : "");
    }
  }
  GardState2.Compartment = Compartment;
  GardState2.schemaElement = GardState2.Facet.define({
    name: "schemaElement",
    combine: (values) => values.reduce((set, elt) => set.concat(elt), none$2),
    static: true
  });
  GardState2.readOnly = GardState2.Facet.define({
    name: "readOnly",
    combine: (values) => values.length ? values[0] : false
  });
  GardState2.textLTR = GardState2.Facet.define({
    name: "textLTR",
    combine: (values) => values.length ? values[0] : true,
    static: true
  });
  GardState2.textblockLTR = GardState2.Facet.define({
    name: "textblockLTR",
    static: true
  });
  GardState2.visualCursorMotion = GardState2.Facet.define({
    name: "visualCursorMotion",
    combine(values) {
      return !values.length ? true : values[0];
    },
    static: true
  });
  GardState2.isAtom = GardState2.Facet.define({
    name: "isAtom",
    static: true,
    combine(inputs) {
      let map = /* @__PURE__ */ new Map();
      for (let i = inputs.length - 1; i >= 0; i--)
        map.set(inputs[i][0], inputs[i][1]);
      return map;
    }
  });
  return GardState2;
})(GardState);
const initField = /* @__PURE__ */ GardState.Facet.define({
  name: "init",
  static: true
});
function addValue(set, value) {
  if (set.indexOf(value) < 0)
    set.push(value);
}
function mkPrec(value, name) {
  return (ext) => new PrecExtension(ext, value, name);
}
class PrecExtension {
  inner;
  prec;
  name;
  constructor(inner, prec, name) {
    this.inner = inner;
    this.prec = prec;
    this.name = name;
  }
  extension;
  toString() {
    return `Prec.${this.name}(${this.inner})`;
  }
}
function sameArray(a, b) {
  return a == b || a.length == b.length && a.every((e, i) => e === b[i]);
}
class DependencySet {
  doc = false;
  sel = false;
  schema = false;
  addrs = [];
  count = 0;
  update(deps, addresses) {
    while (this.count < deps.length) {
      let dep = deps[this.count++];
      if (dep === "doc")
        this.doc = true;
      else if (dep === "selection")
        this.sel = true;
      else if (dep === "schema")
        this.schema = true;
      else if (((addresses[dep.id] ?? 1) & 1) == 0)
        this.addrs.push(addresses[dep.id]);
    }
  }
}
class FacetProvider {
  facet;
  id;
  flags;
  value;
  extension;
  constructor(facet, id, flags, value) {
    this.facet = facet;
    this.id = id;
    this.flags = flags;
    this.value = value;
  }
  toString() {
    return `${this.facet}(${this.flags & 1 ? debugString(this.value) : "dynamic"})`;
  }
}
function compareArray(a, b, compare) {
  if (a.length != b.length)
    return false;
  for (let i = 0; i < a.length; i++)
    if (!compare(a[i], b[i]))
      return false;
  return true;
}
function ensureAll(state, addrs) {
  let changed = false;
  for (let addr of addrs)
    if (ensureAddr(state, addr) & 1)
      changed = true;
  return changed;
}
function dynamicFacetSlot(addresses, facet, providers) {
  let providerAddrs = providers.map((p) => addresses[p.id]);
  let dynamic = providerAddrs.filter((p) => !(p & 1));
  let idx = addresses[facet.id] >> 1;
  function get(state) {
    let values = [];
    for (let i = 0; i < providerAddrs.length; i++) {
      let value = getAddr(state, providerAddrs[i]);
      if (providers[i].flags & 2)
        for (let val of value)
          values.push(val);
      else
        values.push(value);
    }
    return facet.combine(values);
  }
  return {
    create(state) {
      for (let addr of providerAddrs)
        ensureAddr(state, addr);
      state.values[idx] = get(state);
      return 1;
    },
    update(state, tr) {
      if (!ensureAll(state, dynamic))
        return 0;
      let value = get(state);
      if (facet.compare(value, state.values[idx]))
        return 0;
      state.values[idx] = value;
      return 1;
    },
    reconfigure(state, oldState) {
      let depChanged = ensureAll(state, providerAddrs);
      let oldProviders = oldState.config.facets[facet.id], oldValue = oldState.facet(facet);
      if (oldProviders && !depChanged && sameArray(providers, oldProviders)) {
        state.values[idx] = oldValue;
        return 0;
      }
      let value = get(state);
      if (facet.compare(value, oldValue)) {
        state.values[idx] = oldValue;
        return 0;
      }
      state.values[idx] = value;
      return 1;
    }
  };
}
function ensureAddr(state, addr) {
  if (addr & 1)
    return 2;
  let idx = addr >> 1;
  let status = state.status[idx];
  if (status == 4)
    throw new Error("Cyclic dependency between fields and/or facets");
  if (status & 2)
    return status;
  state.status[idx] = 4;
  let changed = state.computeSlot(state, state.config.dynamicSlots[idx]);
  return state.status[idx] = 2 | changed;
}
function getAddr(state, addr) {
  return addr & 1 ? state.config.staticValues[addr >> 1] : state.values[addr >> 1];
}
class CompartmentInstance {
  compartment;
  inner;
  constructor(compartment, inner) {
    this.compartment = compartment;
    this.inner = inner;
  }
  extension;
  toString() {
    return `${this.compartment}(${this.inner})`;
  }
}
GardSelection = /* @__PURE__ */ ((GardSelection2) => {
  GardSelection2.selectionType = GardState.Facet.define({
    name: "selectionType",
    combine(values) {
      let types2 = [GardSelection2.Text.type, GardSelection2.Node.type, ...values];
      for (let i = 0; i < types2.length; i++)
        for (let j = i + 1; j < types2.length; j++) {
          if (types2[i].tag == types2[j].tag)
            throw new Error("Duplicate selection JSON tag: " + types2[i].tag);
        }
      return types2;
    },
    static: true
  });
  return GardSelection2;
})(GardSelection);
Transaction = /* @__PURE__ */ ((Transaction2) => {
  Transaction2.extender = GardState.Facet.define({ name: "extender" });
  return Transaction2;
})(Transaction);
Transaction = /* @__PURE__ */ ((Transaction2) => {
  Transaction2.appender = GardState.Facet.define({ name: "appender" });
  return Transaction2;
})(Transaction);
function getParseRules(config, schema) {
  let base = parse.Rule.Set.fromSchema(schema);
  let add = config.staticFacet(GardState.parseRule);
  return add.length ? parse.Rule.Set.of(base.rules.concat(add)) : base;
}
const parseRules = /* @__PURE__ */ GardState.Field.Derived.define((state) => {
  return getParseRules(state.config, state.schema);
});
GardState = /* @__PURE__ */ ((GardState2) => {
  GardState2.parseRule = GardState2.Facet.define({ static: true, enables: parseRules });
  return GardState2;
})(GardState);
const C = "ͼ";
const COUNT = typeof Symbol == "undefined" ? "__" + C : Symbol.for(C);
const SET = typeof Symbol == "undefined" ? "__styleSet" + Math.floor(Math.random() * 1e8) : /* @__PURE__ */ Symbol("styleSet");
const top = typeof globalThis != "undefined" ? globalThis : typeof window != "undefined" ? window : {};
class StyleModule {
  // :: (Object<Style>, ?{finish: ?(string) → string})
  // Create a style module from the given spec.
  //
  // When `finish` is given, it is called on regular (non-`@`)
  // selectors (after `&` expansion) to compute the final selector.
  constructor(spec, options) {
    this.rules = [];
    let { finish } = options || {};
    function render(selectors, spec2, target, isKeyframes) {
      let local = [], isAt = /^@(\w+)\b/.exec(selectors[0]), keyframes = isAt && isAt[1] == "keyframes";
      if (isAt && spec2 == null) return target.push(selectors[0] + ";");
      for (let prop in spec2) {
        let value = spec2[prop];
        if (/&/.test(prop)) {
          render(
            prop.split(/,\s*/).map((part) => selectors.map((sel) => part.replace(/&/, sel))).reduce((a, b) => a.concat(b)),
            value,
            target
          );
        } else if (value && typeof value == "object") {
          if (!isAt) throw new RangeError("The value of a property (" + prop + ") should be a primitive value.");
          render(splitSelector(prop), value, local, keyframes);
        } else if (value != null) {
          if (!/^--/.test(prop)) prop = prop.replace(/_.*/, "").replace(/[A-Z]/g, (l) => "-" + l.toLowerCase());
          local.push(prop + ": " + value + ";");
        }
      }
      if (local.length || keyframes) {
        target.push((finish && !isAt && !isKeyframes ? selectors.map(finish) : selectors).join(", ") + " {" + local.join(" ") + "}");
      }
    }
    for (let prop in spec) render(splitSelector(prop), spec[prop], this.rules);
  }
  // :: () → string
  // Returns a string containing the module's CSS rules.
  getRules() {
    return this.rules.join("\n");
  }
  // :: () → string
  // Generate a new unique CSS class name.
  static newName() {
    let id = top[COUNT] || 1;
    top[COUNT] = id + 1;
    return C + id.toString(36);
  }
  // :: (union<Document, ShadowRoot>, union<[StyleModule], StyleModule>, ?{nonce: ?string})
  //
  // Mount the given set of modules in the given DOM root, which ensures
  // that the CSS rules defined by the module are available in that
  // context.
  //
  // Rules are only added to the document once per root.
  //
  // Rule order will follow the order of the modules, so that rules from
  // modules later in the array take precedence of those from earlier
  // modules. If you call this function multiple times for the same root
  // in a way that changes the order of already mounted modules, the old
  // order will be changed.
  //
  // If a Content Security Policy nonce is provided, it is added to
  // the `<style>` tag generated by the library.
  static mount(root, modules, options) {
    let set = root[SET], nonce = options && options.nonce;
    if (!set) set = new StyleSet(root, nonce);
    else if (nonce) set.setNonce(nonce);
    set.mount(Array.isArray(modules) ? modules : [modules], root);
  }
}
function splitSelector(selector) {
  if (/^@/.test(selector)) return [selector];
  let result = [], depth2 = 0, inStr = null, lastNonSpace = 0, cut = 0;
  for (let i = 0; i < selector.length; i++) {
    let next = selector[i];
    if (next == "\\") {
      i++;
    } else if (next == '"' || next == "'") {
      if (next == inStr) inStr = false;
      else if (!inStr) inStr = next;
    } else if ((next == "[" || next == "(") && !inStr) {
      depth2++;
    } else if ((next == "]" || next == ")") && !inStr) {
      depth2--;
    } else if (next == "," && !depth2 && !inStr) {
      result.push(selector.slice(cut, lastNonSpace));
      cut = i + 1;
    }
    if (/\S/.test(next)) lastNonSpace = i + 1;
    else if (i == cut) cut++;
  }
  result.push(selector.slice(cut, lastNonSpace));
  return result;
}
let adoptedSet = /* @__PURE__ */ new Map();
class StyleSet {
  constructor(root, nonce) {
    let doc2 = root.ownerDocument || root, win = doc2.defaultView;
    if (!root.head && root.adoptedStyleSheets && win.CSSStyleSheet) {
      let adopted = adoptedSet.get(doc2);
      if (adopted) return root[SET] = adopted;
      this.sheet = new win.CSSStyleSheet();
      adoptedSet.set(doc2, this);
    } else {
      this.styleTag = doc2.createElement("style");
      if (nonce) this.styleTag.setAttribute("nonce", nonce);
    }
    this.modules = [];
    root[SET] = this;
  }
  mount(modules, root) {
    let sheet = this.sheet;
    let pos = 0, j = 0;
    let changed = false;
    for (let i = 0; i < modules.length; i++) {
      let mod = modules[i], index = this.modules.indexOf(mod);
      if (index < j && index > -1) {
        this.modules.splice(index, 1);
        changed = true;
        j--;
        index = -1;
      }
      if (index == -1) {
        this.modules.splice(j++, 0, mod);
        changed = true;
        if (sheet) for (let k = 0; k < mod.rules.length; k++)
          sheet.insertRule(mod.rules[k], pos++);
      } else {
        while (j < index) pos += this.modules[j++].rules.length;
        pos += mod.rules.length;
        j++;
      }
    }
    if (sheet) {
      if (root.adoptedStyleSheets.indexOf(this.sheet) < 0)
        root.adoptedStyleSheets = [this.sheet, ...root.adoptedStyleSheets];
    } else {
      if (changed) {
        let text = "";
        for (let i = 0; i < this.modules.length; i++)
          text += this.modules[i].getRules() + "\n";
        this.styleTag.textContent = text;
      }
      let target = root.head || root;
      if (this.styleTag.parentNode != target)
        target.insertBefore(this.styleTag, target.firstChild);
    }
  }
  setNonce(nonce) {
    if (this.styleTag && this.styleTag.getAttribute("nonce") != nonce)
      this.styleTag.setAttribute("nonce", nonce);
  }
}
let Set$1 = class Set2 {
};
function findAbove(array, start, n) {
  let from = start, to = array.length;
  for (; ; ) {
    if (from == to)
      return from;
    let mid = from + to >> 1;
    if (array[mid] > n)
      to = mid;
    else
      from = mid + 1;
  }
}
function addReplacements(changes, replace) {
  let add = [], at = 0, len = changes.newLength;
  for (let repl of replace) {
    if (repl.from < at)
      throw new Error("Replacing ranges must be ordered and non-overlapping");
    if (repl.to > len)
      throw new Error("Replacing range out of bounds");
    if (repl.from > at)
      add.push(repl.from - at, -1);
    add.push(repl.to - repl.from, repl.to - repl.from);
    at = repl.to;
  }
  if (len > at)
    add.push(len - at, -1);
  return ChangeSet.composeSections(changes.sections, add);
}
function heapBubble(heap, index, cmp) {
  for (let cur = heap[index]; ; ) {
    let childIndex = (index << 1) + 1;
    if (childIndex >= heap.length)
      break;
    let child = heap[childIndex];
    if (childIndex + 1 < heap.length && cmp(child, heap[childIndex + 1]) >= 0) {
      child = heap[childIndex + 1];
      childIndex++;
    }
    if (cmp(cur, child) < 0)
      break;
    heap[childIndex] = cur;
    heap[index] = child;
    index = childIndex;
  }
}
function heapSink(heap, index, cmp) {
  let elt = heap[index];
  while (index > 0) {
    let parent = index - 1 >> 1;
    if (cmp(heap[parent], elt) < 0)
      break;
    heap[index] = heap[parent];
    heap[parent] = elt;
    index = parent;
  }
}
function heapPop(heap, cmp) {
  let last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    heapBubble(heap, 0, cmp);
  }
}
class HeapCursor {
  cmp;
  cursors;
  heap = [];
  constructor(cmp, cursors) {
    this.cmp = cmp;
    this.cursors = cursors;
    for (let cur of cursors)
      if (cur.value) {
        this.heap.push(cur);
        heapSink(this.heap, this.heap.length - 1, cmp);
      }
    this.fill();
  }
  fill() {
    if (this.heap.length) {
      ({ from: this.from, to: this.to, value: this.value } = this.heap[0]);
    } else {
      this.from = this.to = 1e9;
      this.value = null;
    }
  }
  goto(pos, side) {
    this.heap = [];
    for (let cur of this.cursors) {
      cur.goto(pos, side);
      if (cur.value) {
        this.heap.push(cur);
        heapSink(this.heap, this.heap.length - 1, this.cmp);
      }
    }
    this.fill();
  }
  next() {
    if (this.heap.length) {
      this.heap[0].next();
      if (this.heap[0].value)
        heapBubble(this.heap, 0, this.cmp);
      else
        heapPop(this.heap, this.cmp);
      this.fill();
    }
  }
  get set() {
    return this.heap.length ? this.heap[0].set : null;
  }
}
let Chunk$1 = class Chunk {
  start;
  from;
  to;
  value;
  constructor(start, from, to, value) {
    this.start = start;
    this.from = from;
    this.to = to;
    this.value = value;
  }
  get end() {
    return this.start + this.to[this.to.length - 1];
  }
  move(start) {
    return start == this.start ? this : new Chunk(start, this.from, this.to, this.value);
  }
};
let SetBuilder$1 = class SetBuilder {
  chunks = [];
  spilled = null;
  lastTo = -1;
  lastFrom = -1;
  closed = false;
  get next() {
    return this.spilled || (this.spilled = new SetBuilder());
  }
  addChunk(chunk) {
    if (chunk.start < this.lastTo) {
      this.next.addChunk(chunk);
    } else {
      this.chunks.push(chunk);
      this.lastTo = chunk.end;
      this.closed = true;
    }
  }
  add(source, pre) {
    if (typeof source != "function") {
      let array = source;
      source = (add) => {
        for (let [from, to, value] of array)
          add(from, to, value);
      };
    }
    source((value, from, to = from) => {
      if (pre)
        pre(from, to);
      this.addRange(value, from, to);
    });
  }
  addRange(value, from, to) {
    if (from >= to)
      throw new Error("Ranges cannot be empty");
    for (let target = this; ; target = target.next)
      if (target.lastTo <= from) {
        target.addInner(value, from, to);
        break;
      }
  }
  addInner(value, from, to) {
    let chunk;
    if (this.chunks.length && !this.closed) {
      chunk = this.chunks[this.chunks.length - 1];
      if (chunk.value.length >= 512)
        chunk = void 0;
    }
    if (!chunk) {
      this.chunks.push(chunk = new Chunk$1(from, [], [], []));
      this.closed = false;
    }
    chunk.from.push(from - chunk.start);
    chunk.to.push(to - chunk.start);
    chunk.value.push(value);
    this.lastFrom = from;
    this.lastTo = to;
  }
  finish(plus = null) {
    let next = this.spilled ? this.spilled.finish(plus) : plus;
    if (!this.chunks.length)
      return next || RangeSet.empty;
    return RangeSet.new(this.chunks, next);
  }
};
class RangeSet extends Set$1 {
  chunks;
  next;
  constructor(chunks, next) {
    super();
    this.chunks = chunks;
    this.next = next;
  }
  static new(chunks, next) {
    return new RangeSet(chunks, next);
  }
  static create(source) {
    let build = new SetBuilder$1();
    build.add(source, (from) => {
      if (from < build.lastFrom)
        throw new Error("Ranges must be added in order");
    });
    return build.finish();
  }
  get length() {
    return Math.max(this.chunks.length ? this.chunks[this.chunks.length - 1].end : 0, this.next ? this.next.length : 0);
  }
  get empty() {
    return this == RangeSet.empty;
  }
  cursor(from = 0) {
    if (!this.next)
      return new LayerCursor(this, this.chunks, from);
    let cursors = [];
    for (let layer = this; layer; layer = layer.next)
      cursors.push(new LayerCursor(this, layer.chunks, from));
    return new HeapCursor(cmpCursor$1, cursors);
  }
  static cursor(sets, from = 0) {
    let cursors = [];
    for (let set of sets)
      if (!set.empty) {
        for (let layer = set; layer; layer = layer.next)
          cursors.push(new LayerCursor(set, layer.chunks, from));
      }
    return cursors.length == 0 ? RangeSet.empty.cursor() : cursors.length == 1 ? cursors[0] : new HeapCursor(cmpCursor$1, cursors);
  }
  map(map, replace = []) {
    let { sections } = map;
    if (replace.length)
      sections = addReplacements(map, replace);
    else if (map.empty)
      return this;
    return this.mapInner(sections, map, replace);
  }
  mapInner(sections, map, replace) {
    let cursor = new LayerCursor(this, this.chunks, 0);
    let replI = 0, posA = 0, posB = 0;
    let build = new SetBuilder$1();
    for (let i = 0; i < sections.length; ) {
      let len = sections[i++], ins = sections[i++], endA = posA + len;
      if (ins < 0) {
        while (i < sections.length && sections[i + 1] < 0) {
          len += sections[i];
          endA = posA + len;
          i += 2;
        }
        let upto = i == sections.length ? 1e9 : endA, off = posB - posA;
        while (cursor.cur) {
          let chunk = cursor.cur;
          if (cursor.i == 0 && chunk.end < upto) {
            build.addChunk(chunk.move(chunk.start + off));
            cursor.next(true);
          } else if (cursor.to < upto) {
            build.addRange(cursor.value, cursor.from + off, cursor.to + off);
            cursor.next();
          } else {
            break;
          }
        }
        posB += len;
      } else {
        let replStartI = replI, endB = posB + ins;
        copyMappedUpto$1(cursor, posA, map, build, replace, replStartI);
        while (replI < replace.length && replace[replI].from < endB) {
          let repl = replace[replI++];
          if (repl.add)
            build.add(repl.add);
        }
        if (len && cursor.to < endA)
          cursor.goto(endA - 1);
        copyMappedUpto$1(cursor, endA, map, build, replace, replStartI);
        posB = endB;
      }
      posA = endA;
    }
    return build.finish(this.next && this.next.mapInner(sections, map, replace));
  }
  modify(spec) {
    let { replace, add, filter } = spec;
    let result = this;
    if (replace && replace.length) {
      result = result.map(ChangeSet.empty(Math.max(result.length, replace[replace.length - 1].to)), replace);
    }
    return add || filter ? result.modifyInner(add, filter) : result;
  }
  modifyInner(add, filter) {
    let build = new SetBuilder$1();
    let cursor = new LayerCursor(this, this.chunks, 0);
    let advance = (pos) => {
      for (; ; ) {
        let { cur } = cursor;
        if (!cur)
          return;
        if (cursor.i == 0 && cur.end <= pos && !filter && (cur.value.length > 512 >> 1 || cursor.chunkI < this.chunks.length - 1 && this.chunks[cursor.chunkI + 1].start <= pos)) {
          build.addChunk(cur);
          cursor.next(true);
        } else if (cursor.from > pos) {
          break;
        } else {
          if (!filter || filter(cursor.value, cursor.from, cursor.to))
            build.addRange(cursor.value, cursor.from, cursor.to);
          cursor.next();
        }
      }
    };
    if (add)
      build.add(add, advance);
    advance(1e9);
    return build.finish(this.next && this.next.modifyInner(void 0, filter));
  }
  compareRange(fromA, b, fromB, len, change) {
    if (this == b)
      return;
    let curA = new LayerCursor(this, this.chunks, fromA), curB = new LayerCursor(b, b.chunks, fromB), off = fromB - fromA;
    let end = fromB + len, startA = -1, endA = -1, startB = -1, endB = -1;
    for (; ; ) {
      if (startA >= endA)
        [startA, endA] = curA.value ? [Math.max(fromB, curA.from + off), Math.min(end, curA.to + off)] : [1e9, 1e9];
      if (startB >= endB)
        [startB, endB] = curB.value ? [Math.max(fromB, curB.from), Math.min(end, curB.to)] : [1e9, 1e9];
      let start = Math.min(startA, startB), upto;
      if (start >= end)
        break;
      if (startA < startB) {
        change(startA, upto = Math.min(endA, startB));
        startA = upto;
      } else if (startB < startA) {
        change(startB, upto = Math.min(endB, startA));
        startB = upto;
      } else if (curA.cur.value == curB.cur.value) {
        curA.next(true);
        curB.next(true);
        startA = startB = 1e9;
        continue;
      } else {
        upto = Math.min(endA, endB);
        if (!curA.value.eq(curB.value))
          change(startA, upto);
        startA = startB = upto;
      }
      if (startA >= endA)
        curA.next();
      if (startB >= endB)
        curB.next();
    }
    if (this.next || b.next)
      (this.next || RangeSet.empty).compareRange(fromA, b.next || RangeSet.empty, fromB, len, change);
  }
  static empty = /* @__PURE__ */ (() => new RangeSet([], null))();
}
function copyMappedUpto$1(cursor, upto, map, build, replace, replI) {
  while (cursor.value && cursor.from <= upto) {
    let value = cursor.value;
    let from = map.mapPos(cursor.from, value.inclusiveStart ? -1 : 1);
    let to = map.mapPos(cursor.to, value.inclusiveEnd ? 1 : -1);
    let filtered = from >= to;
    for (let i = replI; !filtered && i < replace.length && replace[i].from < to; i++) {
      if (replace[i].to > from)
        filtered = true;
    }
    if (!filtered)
      build.addRange(value, from, to);
    cursor.next();
  }
}
class LayerCursor {
  set;
  chunks;
  chunkI = 0;
  i = 0;
  from = 0;
  constructor(set, chunks, start) {
    this.set = set;
    this.chunks = chunks;
    this.goto(start);
  }
  goto(pos) {
    if (pos < this.from)
      this.chunkI = this.i = 0;
    else if (pos < this.to)
      return;
    let { chunks } = this;
    while (this.chunkI < chunks.length && chunks[this.chunkI].end <= pos) {
      this.chunkI++;
      this.i = 0;
    }
    if (this.chunkI == chunks.length) {
      this.i = 0;
      this.from = this.to = 1e9;
      this.cur = this.value = null;
    } else {
      let chunk = this.cur = chunks[this.chunkI];
      let i = this.i = findAbove(chunk.to, this.i, pos - chunk.start);
      this.from = chunk.from[i] + chunk.start;
      this.to = chunk.to[i] + chunk.start;
      this.value = chunk.value[i];
    }
  }
  next(chunk) {
    let { cur } = this;
    if (!cur)
      return;
    if (!chunk && this.i < cur.value.length - 1) {
      this.i++;
    } else {
      this.chunkI++;
      this.i = 0;
      if (this.chunkI == this.chunks.length) {
        this.from = this.to = 1e9;
        this.value = this.cur = null;
        return;
      } else {
        cur = this.cur = this.chunks[this.chunkI];
      }
    }
    this.from = cur.from[this.i] + cur.start;
    this.to = cur.to[this.i] + cur.start;
    this.value = cur.value[this.i];
  }
}
let cmpCursor$1 = (a, b) => {
  return a.from - b.from || (a.value.inclusiveStart ? b.value.inclusiveStart ? 0 : 1 : -1) || a.to - b.to;
};
class Chunk2 {
  start;
  pos;
  value;
  constructor(start, pos, value) {
    this.start = start;
    this.pos = pos;
    this.value = value;
  }
  get end() {
    return this.start + this.pos[this.pos.length - 1];
  }
  get startSide() {
    return this.value[0].side;
  }
  get endSide() {
    return this.value[this.value.length - 1].side;
  }
  move(start) {
    return start == this.start ? this : new Chunk2(start, this.pos, this.value);
  }
}
class SetBuilder2 {
  chunks = [];
  lastPos = -1;
  lastSide = -1;
  closed = 0;
  addChunk(chunk) {
    this.chunks.push(chunk);
    this.lastPos = chunk.end;
    this.lastSide = chunk.endSide;
    this.closed = this.chunks.length;
  }
  add(source, pre) {
    if (typeof source != "function") {
      let array = source;
      source = (add) => {
        for (let [value, from, to] of array)
          add(value, from, to);
      };
    }
    source((value, from, to) => {
      if (to != null && from != to)
        throw new Error("Points cannot cover content");
      if (pre)
        pre(value, from);
      this.addPoint(value, from);
    });
  }
  addPoint(value, pos) {
    let chunk;
    if (this.closed < this.chunks.length) {
      chunk = this.chunks[this.chunks.length - 1];
      if (chunk.value.length >= 512)
        chunk = void 0;
    }
    if (!chunk)
      this.chunks.push(chunk = new Chunk2(pos, [], []));
    chunk.pos.push(pos - chunk.start);
    chunk.value.push(value);
    if ((pos - this.lastPos || value.side - this.lastSide) >= 0) {
      this.lastPos = pos;
      this.lastSide = value.side;
    } else {
      for (let i = chunk.value.length - 1, chunkI = this.chunks.length - 1; ; ) {
        let nextI = i - 1, nextChunk = chunk;
        if (nextI < 0) {
          if (!chunkI)
            break;
          nextChunk = this.chunks[--chunkI];
          if (this.closed > chunkI)
            nextChunk = this.chunks[chunkI] = new Chunk2(nextChunk.start, nextChunk.pos.slice(), nextChunk.value.slice());
          nextI = nextChunk.value.length - 1;
        }
        if ((pos - (nextChunk.pos[nextI] + nextChunk.start) || value.side - nextChunk.value[nextI].side) >= 0)
          break;
        chunk.pos[i] = nextChunk.pos[nextI] + nextChunk.start - chunk.start;
        chunk.value[i] = nextChunk.value[nextI];
        nextChunk.pos[nextI] = pos - nextChunk.start;
        nextChunk.value[nextI] = value;
        i = nextI;
        chunk = nextChunk;
      }
    }
  }
  finish() {
    return this.chunks.length ? PointSet.new(this.chunks) : PointSet.empty;
  }
}
class PointSet {
  chunks;
  constructor(chunks) {
    this.chunks = chunks;
  }
  static new(chunks) {
    return new PointSet(chunks);
  }
  static create(source) {
    let build = new SetBuilder2();
    build.add(source, (value, from) => {
      if ((from - build.lastPos || value.side - build.lastSide) < 0)
        throw new Error("Points must be added in order");
    });
    return build.finish();
  }
  get length() {
    return this.chunks.length ? this.chunks[this.chunks.length - 1].end : 0;
  }
  get empty() {
    return this == PointSet.empty;
  }
  cursor(from = 0, side = -1e9) {
    return new PointCursor(this, from, side);
  }
  static cursor(sets, from = 0, side = -1e9) {
    let cursors = [];
    for (let set of sets)
      if (!set.empty)
        cursors.push(set.cursor(from, side));
    return cursors.length == 0 ? PointSet.empty.cursor() : cursors.length == 1 ? cursors[0] : new HeapCursor(cmpCursor, cursors);
  }
  at(pos, pred) {
    for (let chunk of this.chunks) {
      if (chunk.start > pos)
        break;
      if (chunk.end < pos)
        continue;
      for (let index = findAbove(chunk.pos, 0, pos - chunk.start - 1); index < chunk.pos.length && chunk.pos[index] + chunk.start == pos; index++) {
        if (!pred || pred(chunk.value[index]))
          return chunk.value[index];
      }
    }
    return void 0;
  }
  map(map, replace = []) {
    let { sections } = map;
    if (replace.length)
      sections = addReplacements(map, replace);
    else if (map.empty)
      return this;
    return this.mapInner(sections, map, replace);
  }
  mapInner(sections, map, replace) {
    let cursor = new PointCursor(this, 0, -1e9);
    let replI = 0, posA = 0, posB = 0;
    let build = new SetBuilder2();
    for (let i = 0; i < sections.length; ) {
      let len = sections[i++], ins = sections[i++];
      if (ins < 0) {
        while (i < sections.length && sections[i + 1] < 0) {
          len += sections[i];
          i += 2;
        }
        let upto = i == sections.length ? 1e9 : posA + len, off = posB - posA;
        while (cursor.cur) {
          let chunk = cursor.cur;
          if (cursor.i == 0 && chunk.end < upto) {
            build.addChunk(chunk.move(chunk.start + off));
            cursor.next(true);
          } else if (cursor.from < upto) {
            build.addPoint(cursor.value, cursor.from + off);
            cursor.next();
          } else {
            break;
          }
        }
        posB += len;
      } else {
        let replStartI = replI, endB = posB + ins;
        copyMappedUpto(cursor, posA, map, build, replace, replStartI);
        while (replI < replace.length && replace[replI].from < endB) {
          let repl = replace[replI++];
          if (repl.add)
            build.add(repl.add);
        }
        if (len)
          cursor.goto(posA + len, -1e9);
        copyMappedUpto(cursor, posA + len, map, build, replace, replStartI);
        posB = endB;
      }
      posA += len;
    }
    return build.finish();
  }
  modify(spec) {
    let { replace, add, filter } = spec;
    let result = this;
    if (replace && replace.length) {
      result = result.map(ChangeSet.empty(Math.max(result.length, replace[replace.length - 1].to)), replace);
    }
    return add || filter ? result.modifyInner(add, filter) : result;
  }
  modifyInner(add, filter) {
    let build = new SetBuilder2();
    let cursor = new PointCursor(this, 0, -1e9);
    let advance = (_, pos) => {
      for (; ; ) {
        let { cur } = cursor;
        if (!cur)
          return;
        if (cursor.i == 0 && cur.end <= pos && !filter && (cur.value.length > 512 >> 1 || cursor.chunkI < this.chunks.length - 1 && this.chunks[cursor.chunkI + 1].start <= pos)) {
          build.addChunk(cur);
          cursor.next(true);
        } else if (cursor.from >= pos) {
          break;
        } else {
          if (!filter || filter(cursor.value, cursor.from, cursor.to))
            build.addPoint(cursor.value, cursor.from);
          cursor.next();
        }
      }
    };
    if (add)
      build.add(add, advance);
    advance(null, 1e9);
    return build.finish();
  }
  compareRange(fromA, b, fromB, len, change) {
    if (this == b)
      return;
    let curA = new PointCursor(this, fromA, -1e9), curB = new PointCursor(b, fromB, -1e9);
    let off = fromB - fromA, endB = fromB + len;
    for (; ; ) {
      let nextA = curA.value ? curA.from + off : 1e9, nextB = curB.value ? curB.from : 1e9;
      if (Math.min(nextA, nextB) > endB)
        break;
      let cmp = nextA - nextB || curA.side - curB.side;
      if (cmp == 0 && curA.cur.value == curB.cur.value) {
        curA.next(true);
        curB.next(true);
      } else if (cmp == 0 && curA.value.eq(curB.value)) {
        curA.next();
        curB.next();
      } else if (cmp < 0) {
        change(nextA, curA.value);
        curA.next();
      } else {
        change(nextB, curB.value);
        curB.next();
      }
    }
  }
  static empty = /* @__PURE__ */ (() => new PointSet([]))();
}
function copyMappedUpto(cursor, upto, map, build, replace, replI) {
  while (cursor.value && cursor.from <= upto) {
    let value = cursor.value;
    let pos = map.mapPos(cursor.from, value.side < 0 ? -1 : 1, value.trackMode);
    if (pos != null) {
      let filtered = false;
      for (let i = replI; !filtered && i < replace.length && replace[i].from <= pos; i++) {
        if (replace[i].to >= pos)
          filtered = true;
      }
      if (!filtered)
        build.addPoint(value, pos);
    }
    cursor.next();
  }
}
class PointCursor {
  set;
  chunkI = 0;
  i = 0;
  from = -1;
  constructor(set, start, side) {
    this.set = set;
    this.goto(start, side);
  }
  get to() {
    return this.from;
  }
  get side() {
    return this.value ? this.value.side : 1e9;
  }
  goto(pos, side) {
    let diff = pos - this.from || side - this.side;
    if (diff == 0 && this.cur) {
      for (; ; this.i--) {
        if (!this.i) {
          this.chunkI = 0;
          break;
        }
        if ((pos - (this.cur.pos[this.i - 1] + this.cur.start) || side - this.cur.value[this.i - 1].side) < 0)
          break;
      }
    } else if (diff <= 0) {
      this.chunkI = this.i = 0;
    }
    for (let first2 = true; ; ) {
      if (this.chunkI == this.set.chunks.length) {
        this.from = 1e9;
        this.cur = this.value = null;
        break;
      }
      let chunk = this.set.chunks[this.chunkI];
      if (chunk.end < pos || this.i == chunk.value.length) {
        this.chunkI++;
        this.i = 0;
      } else if (first2) {
        this.i = findAbove(chunk.pos, this.i, pos - chunk.start - 1);
        first2 = false;
      } else if ((pos - (chunk.start + chunk.pos[this.i]) || side - chunk.value[this.i].side) > 0) {
        this.i++;
      } else {
        this.cur = chunk;
        this.from = chunk.pos[this.i] + chunk.start;
        this.value = chunk.value[this.i];
        break;
      }
    }
  }
  next(chunk) {
    let { cur } = this;
    if (!cur)
      return;
    if (!chunk && this.i < cur.value.length - 1) {
      this.i++;
    } else {
      this.chunkI++;
      this.i = 0;
      if (this.chunkI == this.set.chunks.length) {
        this.value = this.cur = null;
        return;
      } else {
        cur = this.cur = this.set.chunks[this.chunkI];
      }
    }
    this.from = cur.pos[this.i] + cur.start;
    this.value = cur.value[this.i];
  }
}
function cmpCursor(a, b) {
  return a.from - b.from || a.value.side - b.value.side;
}
const phraseOverride = /* @__PURE__ */ GardState.Facet.define({
  name: "phraseOverride",
  combine(records) {
    let map = /* @__PURE__ */ new Map();
    for (let i = records.length - 1; i >= 0; i--) {
      let { set, phrases: phrases2 } = records[i];
      let known = map.get(set);
      map.set(set, known ? { ...known, ...phrases2 } : phrases2);
    }
    return map;
  }
});
class PhraseSet {
  phrases;
  constructor(phrases2) {
    this.phrases = phrases2;
  }
  refs = /* @__PURE__ */ new Map();
  get(state, tag, ...insert) {
    let override = state.facet(phraseOverride).get(this);
    let phrase = (override && override[tag]) ?? this.phrases[tag];
    if (insert.length)
      phrase = phrase.replace(/\$(\$|\d*)/g, (m, i) => {
        if (i == "$")
          return "$";
        let n = +(i || 1);
        return !n || n > insert.length ? m : insert[n - 1];
      });
    return phrase;
  }
  ref(tag) {
    let found = this.refs.get(tag);
    if (!found)
      this.refs.set(tag, found = (state, ...insert) => this.get(state, tag, ...insert));
    return found;
  }
  translate(phrases2) {
    return phraseOverride.of({ set: this, phrases: phrases2 });
  }
  translatePartial(phrases2) {
    return phraseOverride.of({ set: this, phrases: phrases2 });
  }
  static define(phrases2) {
    return new PhraseSet(phrases2);
  }
  static didChange(a, b) {
    return a.facet(phraseOverride) != b.facet(phraseOverride);
  }
}
const phrases = /* @__PURE__ */ PhraseSet.define({
  dialog_close: "close",
  group_block: "Block-level editing",
  group_inline: "Inline editing",
  group_history: "Undo history",
  key_bindings: "Keyboard Shortcuts",
  show_keys: "Show keyboard shortcuts",
  overflow_more: "More",
  block_style: "Block style",
  toggle_strong: "Toggle strong emphasis",
  toggle_em: "Toggle emphasis",
  toggle_code: "Toggle code font",
  toggle_underline: "Toggle underline",
  toggle_strikethrough: "Toggle strikethrough",
  toggle_super: "Toggle superscript",
  toggle_sub: "Toggle subscript",
  link_target: "Link target",
  create_link: "Create link",
  insert_break: "Insert line break",
  text_color: "Text color",
  background_color: "Background color",
  undo: "Undo",
  redo: "Redo",
  paragraph: "Paragraph",
  code_block: "Code block",
  code_block_language: "Select code block language",
  heading_1: "Heading 1",
  heading_2: "Heading 2",
  heading_3: "Heading 3",
  heading_4: "Heading 4",
  heading_5: "Heading 5",
  heading_6: "Heading 6",
  toggle_bullet_list: "Toggle bullet list",
  toggle_ordered_list: "Toggle ordered list",
  toggle_quote: "Toggle blockquote",
  alignment: "Alignment",
  align_start: "Align text to block start",
  align_end: "Align text to block end",
  align_left: "Align text to the left",
  align_right: "Align text to the right",
  align_center: "Center text",
  text_dir: "Text direction",
  text_dir_ltr: "Left-to-right text",
  text_dir_rtl: "Right-to-left text",
  text_dir_auto: "Automatic text direction"
});
const G = /* @__PURE__ */ (() => Node.Group)();
const LineBreak = /* @__PURE__ */ (() => Leaf.define("LineBreak", {
  inline: true,
  role: Node.Role.LineBreak,
  toText: () => "\n",
  shape: { element: "br" }
}))();
const Paragraph = /* @__PURE__ */ (() => Plot.define("Paragraph", {
  inlineContent: true,
  group: G.Content,
  defaultBlock: true,
  shape: { element: "p" }
}))();
const Heading = /* @__PURE__ */ (() => Plot.Type.define("Heading", {
  defaultParam: 1,
  validate: (value) => {
    if (typeof value != "number" || Math.floor(value) != value || value < 1 || value > 6)
      throw new ValidationError(`Invalid heading level: ${value}`);
  },
  inlineContent: true,
  group: G.Content,
  shape: { structure: (level) => Elt.mk("h" + level, [0]), atom: false },
  defining: true,
  parseRules: [
    { selector: "h1", param: 1 },
    { selector: "h2", param: 2 },
    { selector: "h3", param: 3 },
    { selector: "h4", param: 4 },
    { selector: "h5", param: 5 },
    { selector: "h6", param: 6 }
  ]
}))();
const Figure = /* @__PURE__ */ (() => Leaf.Type.define("Figure", {
  validate: "string",
  shape: { structure: (src) => Elt.mk("figure", [Elt.mk("img", { src })]) },
  selectable: true,
  group: G.Content,
  parseRules: [{
    selector: "figure:has(img[src])",
    marksFrom: "img[src]",
    readElement: (elt) => elt.querySelector("img[src]").src,
    precedence: 2
  }]
}))();
const Alignment = /* @__PURE__ */ (() => Mark.Type.define("Alignment", {
  target: [G.Textblock, Figure],
  keepOnTypeChange: true,
  shape: { attribute: "style", value: (align) => `text-align: ${align}` },
  validate: (val) => {
    if (val != "end" && val != "center")
      throw new ValidationError(`Invalid aligment value: ${val}`);
  },
  parseRules: [
    { attribute: "style/text-align", readAttribute: (value) => /^(end|center)$/.test(value) ? value : parse.Reject }
  ]
}))();
const Direction = /* @__PURE__ */ (() => Mark.Type.define("Direction", {
  target: G.Textblock,
  keepOnTypeChange: true,
  validate: (val) => {
    if (val != "ltr" && val != "rtl" && val != "auto")
      throw new ValidationError(`Invalid direction value: ${val}`);
  },
  shape: { attribute: "dir", value: 0 }
}))();
const Emphasis = /* @__PURE__ */ Mark.define("Emphasis", {
  rank: 50,
  shape: { element: "em" },
  parseRules: [
    { attribute: "style/font-style", value: "italic" },
    { attribute: "style/font-style", value: "normal", clearMark: (p) => p.name == "Emphasis" }
  ]
});
const Strong = /* @__PURE__ */ Mark.define("Strong", {
  rank: 60,
  shape: { element: "strong" },
  parseRules: [
    {
      attribute: "style/font-weight",
      readAttribute: (value) => /^(bold(er)?|[5-9]\d{2,})$/.test(value) ? null : parse.Reject
    },
    {
      attribute: "style/font-weight",
      readAttribute: (value) => /^(normal|lighter|[1-4]\d{2})$/.test(value) ? null : parse.Reject,
      clearMark: (p) => p.name == "Strong"
    }
  ]
});
const Underline = /* @__PURE__ */ Mark.define("Underline", {
  rank: 40,
  shape: { element: "u" },
  parseRules: [
    { attribute: "style/text-decoration", value: "underline" }
  ]
});
const Link = /* @__PURE__ */ Mark.Type.define("Link", {
  rank: 20,
  validate: "string",
  inclusive: false,
  shape: {
    element: "a",
    preferTarget: "a[href]",
    attributes: (href) => ({ href }),
    readElement: (dom) => dom.getAttribute("href")
  }
});
const Doc = /* @__PURE__ */ (() => Plot.defineDoc({
  blockContent: G.Content
}))();
const commandHandler = /* @__PURE__ */ GardState.Facet.define({
  name: "commandHandler",
  combine(handlers) {
    let map = /* @__PURE__ */ new Map();
    for (let [cmd, handler] of handlers) {
      let list = map.get(cmd);
      if (!list)
        map.set(cmd, list = []);
      list.push(handler);
    }
    return map;
  }
});
const Command = /* @__PURE__ */ (function(Command2) {
  function handler(command, handler2) {
    return commandHandler.of([command, handler2]);
  }
  Command2.handler = handler;
  function bind2(command, param) {
    return { command, param };
  }
  Command2.bind = bind2;
  function dispatch(wg2, command, p) {
    let { command: cmd, param } = typeof command == "object" ? command : { command, param: p ?? null };
    let handlers = wg2.state.facet(commandHandler).get(cmd);
    if (handlers)
      for (let handler2 of handlers) {
        let result2 = handler2(wg2, param);
        if (result2) {
          if (typeof result2 != "boolean")
            wg2.dispatch(result2);
          return true;
        }
      }
    let result = cmd(wg2, param);
    if (typeof result != "boolean")
      wg2.dispatch(result);
    return !!result;
  }
  Command2.dispatch = dispatch;
  return Command2;
})({});
function liftEmptyBlock(state, splitListItem = true) {
  if (!state.selection.isCursor)
    return false;
  let sel = state.sel, block = sel.head.textblockParent;
  if (!block || !sel.head.isAtStart(block) || !sel.head.isAtEnd(block))
    return false;
  if (splitListItem && block.parent?.parent && block.index && block.parent.parent.type.hasRole(Node.Role.List))
    return {
      changes: { from: block.before, insert: [Plot.End, block.parent.tag.split(true)] },
      scrollIntoView: true,
      userEvent: "split.list"
    };
  return liftBlock(state, block);
}
function liftTextblock(state) {
  if (!state.selection.isCursor)
    return false;
  let { head } = state.sel, block = head.textblockParent;
  return !block || !head.isAtStart(block) ? false : liftBlock(state, block);
}
function liftBlock(state, block) {
  let start = block.before, end = block.after, before = [], after = [];
  for (let level = block.parent, index = block.index, atStart = true, atEnd = true, first2 = true; level; first2 = false, index = level.index, level = level.parent) {
    if (!first2 && state.schema.canContain(level.type, block.type))
      return {
        changes: [
          { from: start, to: block.before, insert: before },
          { from: block.after, to: end, insert: after }
        ],
        scrollIntoView: true,
        userEvent: "unwrap"
      };
    if (level.node.isInline || level.type.isolating)
      break;
    if (index)
      atStart = false;
    if (atStart)
      start--;
    else
      before.push(Plot.End);
    if (index < level.content.length - 1)
      atEnd = false;
    if (atEnd)
      end++;
    else
      after.unshift(atStart ? level.tag : level.tag.split(false));
  }
  return false;
}
function createTextblock(state) {
  let { sel, doc: doc2 } = state;
  if (sel.head.parent.node.inlineContent && sel.anchor.parent.node.inlineContent)
    return false;
  let { from, to } = sel;
  let wrap = doc2.schema.findWrapping(from.parent.type, Leaf.Text);
  if (!wrap)
    return false;
  let content = [];
  for (let i = wrap.length - 1; i >= 0; i--)
    content = [wrap[i].create(content)];
  let changes = ChangeSet.create(state.doc, { from: from.pos, to: to.pos, fit: content });
  let placed = content.length ? changes.findInserted((t) => t == content[0].tag) : null;
  return {
    changes,
    selection: placed != null ? ((cx) => GardSelection.near(cx, placed + wrap.length, -1, -1)) : void 0,
    scrollIntoView: true,
    userEvent: "insert.textblock"
  };
}
function enterInCode(state) {
  let { sel } = state, { head } = sel;
  if (!head.parent.node.inlineContent || !head.parent.type.preserveWhitespace || head.parent.start != sel.anchor.parent.start || !state.schema.lineBreak)
    return false;
  if (sel.selection.empty && head.parent.parent && !head.inText && head.index > 1 && head.nodeBefore.type == state.schema.lineBreak.type && (head.pos == head.parent.end || head.nodeAfter.type == state.schema.lineBreak.type) && head.parent.content[head.index - 2].type == state.schema.lineBreak.type) {
    let textblock = state.schema.defaultContentPlot(head.parent.parent.type);
    if (textblock?.type.inlineContent)
      return {
        changes: {
          from: head.pos - 2,
          to: head.pos + 1,
          insert: head.pos == head.parent.end ? [Plot.End, textblock, Plot.End] : [Plot.End, textblock, Plot.End, head.parent.tag]
        },
        selection: GardSelection.cursor(head.pos, -1),
        scrollIntoView: true,
        userEvent: "split.textblock"
      };
  }
  return {
    changes: { from: sel.from.pos, to: sel.to.pos, insert: [state.schema.lineBreak] },
    selection: GardSelection.cursor(sel.from.pos + 1, -1),
    scrollIntoView: true,
    userEvent: "input"
  };
}
function splitTextblock(state, splitListItem = true) {
  let { from, to } = state.sel, { schema } = state.doc;
  let block = from.textblockParent;
  if (!block || !block.parent || block.type.isolating)
    return false;
  let { doc: doc2 } = state, changeSet;
  if (to.pos > from.pos) {
    changeSet = ChangeSet.create(doc2, { from: from.pos, to: to.pos, fit: [] });
    doc2 = changeSet.apply(doc2);
    from = doc2.resolve(changeSet.mapPos(to.pos, -1));
    block = from.textblockParent;
    if (!block || !block.parent)
      return false;
  }
  let tokens = [];
  for (let p = from.parent; ; p = p.parent) {
    tokens.push(Plot.End);
    if (p == block)
      break;
  }
  if (splitListItem && !block.parent.type.hasRole(Node.Role.List) && block.isFirst && block.parent.parent?.type.hasRole(Node.Role.List))
    tokens.push(Plot.End, block.parent.tag.split(false));
  let atEnd = true, insert = tokens.length;
  for (let p = from.parent, index = from.index; ; index = p.index + 1, p = p.parent) {
    if (index < p.node.content.length)
      atEnd = false;
    let tag = p.node.tag.split(atEnd), nextTag = atEnd && !p.type.spec.preserveOnSplitAtEnd ? null : tag;
    if (!nextTag || !schema.canContain(p.parent.type, tag.type)) {
      if (!atEnd)
        return false;
      let defaultType = schema.defaultContentPlot(p.parent.type);
      if (defaultType)
        tag = schema.withMarksFrom(tag, defaultType);
      else
        return false;
    }
    tokens.splice(insert, 0, tag);
    if (p == block)
      break;
  }
  let changes = [{ from: from.pos, insert: tokens }];
  if (from.isAtStart(block)) {
    let deflt = schema.defaultContentPlot(block.parent.type);
    if (deflt && !deflt.eq(block.tag))
      changes.unshift({
        from: block.before,
        to: block.start,
        insert: [schema.withMarksFrom(block.tag, deflt)]
      });
  }
  let add = ChangeSet.create(doc2, changes);
  changeSet = changeSet ? changeSet.compose(add) : add;
  return {
    changes: changeSet,
    selection: GardSelection.cursor(changeSet.mapPos(to.pos, 1)),
    scrollIntoView: true,
    userEvent: "split.textblock"
  };
}
function deleteSelection(state) {
  let { selection } = state;
  if (selection.ranges.every((r) => r.from == r.to))
    return false;
  return autoJoinBlocks(state, {
    changes: selection.replaceWith([]),
    selection: (cx, changes) => selection instanceof GardSelection.Text ? GardSelection.near(cx, changes.mapPos(selection.head, -1), -1) : selection.map(changes, cx),
    scrollIntoView: true,
    userEvent: "delete.selection"
  });
}
function deleteEmptyPlot(state, dir = -1) {
  if (!state.selection.isCursor)
    return false;
  let plot = state.sel.head.parent;
  if (!plot.parent || plot.start < plot.end)
    return false;
  for (let parent = plot.parent; ; parent = parent.parent) {
    if (!parent || parent.type.isolating)
      return false;
    if (parent.content.length > 1 || parent.type.canBeEmpty)
      break;
  }
  return {
    changes: { from: plot.before, to: plot.after, fit: [] },
    selection: (cx, changes) => GardSelection.near(cx, changes.mapPos(state.selection.head), dir, dir),
    scrollIntoView: true,
    userEvent: dir < 0 ? "delete.backward" : "delete.forward"
  };
}
function joinBackward(state) {
  if (!state.selection.isCursor)
    return false;
  let { head } = state.sel, block = head.textblockParent;
  if (!block || !head.isAtStart(block) || block.type.isolating)
    return false;
  let scan = block, target = scan.node;
  while (!scan.index) {
    if (!scan.parent)
      return false;
    scan = scan.parent;
    if (scan.type.isolating || !scan.node.isBlock)
      return false;
  }
  let before = scan.previousSibling, parent = scan.parent.node, pos = scan.start - 1;
  while (before.isLeaf || !before.isTextblock) {
    if (before.isLeaf || state.isAtom(before.type) || before.type.isolating || !before.isBlock)
      return false;
    let last = before.content.length - 1;
    if (last < 0)
      return false;
    parent = before;
    before = before.content[last];
    pos--;
  }
  let { schema } = state.doc;
  let changes = [
    joinBlocks(state.doc.resolve(pos - 1).parent, block),
    clearNonFitting(schema, block, before.type)
  ];
  if (!before.content.length && !before.tag.eq(target.tag) && schema.canContain(parent.type, target.type))
    changes.push({
      from: pos - before.length,
      to: pos - before.length + 1,
      insert: [target.tag]
    });
  return {
    changes: { merge: changes },
    selection: (cx, changeSet) => GardSelection.cursor(changeSet.mapPos(head.pos), -1),
    scrollIntoView: true,
    userEvent: "join.backward"
  };
}
function joinListItems(state) {
  if (!state.selection.isCursor)
    return false;
  let { head } = state.sel;
  if (head.index || head.inText)
    return false;
  for (let scan = head.parent; ; ) {
    let next = scan.parent;
    if (!next)
      return false;
    if (scan.node.isBlock && next.type.hasRole(Node.Role.List)) {
      const prev = scan.previousSibling;
      if (!prev || !prev.isLeaf && scan.content.some((ch) => !state.schema.canContain(prev.type, ch.type)))
        return false;
      return {
        changes: { from: scan.before - 1, to: scan.before + 1 },
        userEvent: "join.backward.list",
        scrollIntoView: true
      };
    }
    if (scan.index)
      return false;
    scan = next;
  }
}
function joinForward(state) {
  if (!state.selection.isCursor)
    return false;
  let { head } = state.sel, block = head.textblockParent;
  if (!block || !head.isAtEnd(block) || block.type.isolating)
    return false;
  let scan = block, target = scan.node;
  for (; ; ) {
    if (!scan.parent)
      return false;
    if (scan.index < scan.parent.content.length - 1)
      break;
    scan = scan.parent;
    if (scan.type.isolating || !scan.node.isBlock)
      return false;
  }
  let after = scan.nextSibling, parent = scan.parent.node, pos = scan.after;
  while (after.isLeaf || !after.isTextblock) {
    if (after.isLeaf || after.type.isolating || state.isAtom(after.type) || !after.isBlock || !after.content.length)
      return false;
    parent = after;
    after = after.content[0];
    pos++;
  }
  let blockAfter = state.doc.resolveNode(pos);
  let { schema } = state.doc;
  let changes = [
    joinBlocks(block, blockAfter),
    clearNonFitting(schema, blockAfter, target.type)
  ];
  if (!target.content.length && !target.tag.eq(after.tag) && schema.canContain(parent.type, after.type))
    changes.push({
      from: block.before,
      to: block.start,
      insert: [schema.withMarksFrom(target.tag, after.tag)]
    });
  return {
    changes: { merge: changes },
    scrollIntoView: true,
    userEvent: "join.forward"
  };
}
function deleteBackward(state, word = false) {
  if (!state.selection.isCursor)
    return false;
  let sel = state.sel;
  let { parent: scan, index, pos } = sel.head;
  if (!sel.head.inText)
    while (!index) {
      if (scan.type.isolating || !scan.parent || !scan.node.contentLength && scan.node.isInline)
        return false;
      index = scan.index;
      scan = scan.parent;
      pos--;
    }
  let next = sel.head.inText ? sel.head.nodeBefore : scan.content[--index];
  for (; ; ) {
    if (next.isPlot && next.type.isolating)
      return false;
    if (next.isLeaf || state.isAtom(next.type) || !next.content.length)
      break;
    next = next.content[next.content.length - 1];
    pos--;
  }
  if (next.is(Leaf.Text)) {
    let size = 0;
    if (word) {
      for (let i = next.param.length, type; ; ) {
        let ch = next.param[i - 1];
        if (/\s/.test(ch)) {
          if (type)
            break;
        } else {
          let next2 = /[\p{Alphabetic}\p{Number}]/u.test(ch) ? "a" : "p";
          if (!type)
            type = next2;
          else if (type != next2)
            break;
        }
        i--;
        size++;
        if (i == 0) {
          if (!index)
            break;
          next = scan.content[--index];
          if (!next.is(Leaf.Text))
            break;
          i = next.param.length;
        }
      }
    } else {
      size = next.length - findClusterBreak(next.param, next.length, false);
    }
    return {
      changes: { from: pos - size, to: pos },
      scrollIntoView: true,
      userEvent: "delete.backward"
    };
  }
  let from = pos - next.length, to = pos;
  let parent = state.doc.resolve(pos).parent;
  if (next.isBlock)
    while (parent && parent.node.isBlock && parent.content.length == 1) {
      if (!parent.parent)
        return false;
      parent = parent.parent;
      from--;
      to++;
    }
  return {
    changes: { from, to },
    scrollIntoView: true,
    userEvent: "delete.backward"
  };
}
function deleteForward(state, word = false) {
  if (!state.selection.isCursor)
    return false;
  let sel = state.sel;
  let { parent: scan, index, pos } = sel.head;
  if (!sel.head.inText)
    while (index == scan.content.length) {
      if (scan.type.isolating || !scan.parent || !scan.node.contentLength && scan.node.isInline)
        return false;
      index = scan.index + 1;
      scan = scan.parent;
      pos++;
    }
  let next = sel.head.inText ? sel.head.nodeAfter : scan.content[index];
  for (; ; ) {
    if (next.isPlot && next.type.isolating)
      return false;
    if (next.isLeaf || state.isAtom(next.type) || !next.content.length)
      break;
    next = next.content[0];
    pos++;
  }
  if (next.is(Leaf.Text)) {
    let size = 0;
    if (word) {
      for (let i = 0, type; ; ) {
        let ch = next.param[i];
        if (/\s/.test(ch)) {
          if (type)
            break;
        } else {
          let next2 = /[\p{Alphabetic}\p{Number}]/u.test(ch) ? "a" : "p";
          if (!type)
            type = next2;
          else if (type != next2)
            break;
        }
        i++;
        size++;
        if (i == next.param.length) {
          if (index == scan.content.length - 1)
            break;
          next = scan.content[++index];
          if (!next.is(Leaf.Text))
            break;
          i = 0;
        }
      }
    } else {
      size = findClusterBreak(next.param, 0);
    }
    return {
      changes: { from: pos, to: pos + size },
      scrollIntoView: true,
      userEvent: "delete.forward"
    };
  }
  let from = pos, to = pos + next.length;
  let parent = state.doc.resolve(pos).parent;
  if (next.isBlock)
    while (parent && parent.node.isBlock && parent.content.length == 1) {
      if (!parent.parent)
        return false;
      parent = parent.parent;
      from--;
      to++;
    }
  return {
    changes: { from, to },
    scrollIntoView: true,
    userEvent: "delete.forward"
  };
}
function selectedTextblocks(state) {
  let textblocks = [], lastBlock = -1;
  for (let { from, to } of state.selection.ranges) {
    state.doc.iterate(from, to, (node, pos, parent) => {
      if (node.isPlot && node.isTextblock && pos > lastBlock) {
        textblocks.push(state.doc.resolveNode(pos));
        lastBlock = pos;
      }
    });
  }
  return textblocks;
}
function clearNonFitting(schema, node, type) {
  let changes = [];
  for (let i = 0, pos = node.start; i < node.content.length; i++) {
    let child = node.content[i], end = pos + child.length;
    if (!schema.canContain(type, child.type))
      changes.push({ from: pos, to: end });
    pos = end;
  }
  return changes;
}
function findWrappable(from, to, wrapper) {
  let dFrom = from.depth, dTo = to.depth;
  let pFrom = from.parent, pTo = to.parent;
  while (dFrom > dTo) {
    pFrom = pFrom.parent;
    dFrom--;
  }
  while (dTo > dFrom) {
    pTo = pTo.parent;
    dTo--;
  }
  let { schema } = from.doc;
  for (; ; ) {
    if (!pFrom.parent || pFrom.type.isolating)
      return null;
    if (pFrom.parent.start == pTo.parent.start && schema.canContain(pFrom.parent.type, wrapper.type))
      break;
    pFrom = pFrom.parent;
    pTo = pTo.parent;
  }
  for (let i = pFrom.index; i < pTo.index + 1; i++) {
    let ch = pFrom.parent.content[i];
    if (!schema.findWrapping(wrapper.type, ch.type))
      return null;
  }
  return {
    from: Pos.create(pFrom.parent, pFrom.before, pFrom.index, 0),
    to: Pos.create(pFrom.parent, pTo.after, pTo.index + 1, 0)
  };
}
function wrapBlockRange(range, wrapper) {
  let changes = [], parent = range.from.parent.node;
  for (let i = range.from.index, openWrappers = 0, pos = range.from.pos; ; i++) {
    let tokens = [];
    for (let j = 0; j < openWrappers; j++)
      tokens.push(Plot.End);
    if (i == range.from.index) {
      tokens.push(wrapper);
    } else if (i == range.to.index) {
      tokens.push(Plot.End);
      changes.push({ from: pos, insert: tokens });
      break;
    }
    let child = parent.content[i];
    let { schema } = range.from.doc;
    let wrapping = schema.findWrapping(wrapper.type, child.type);
    for (let tag of wrapping)
      tokens.push(tag);
    openWrappers = wrapping.length;
    changes.push({ from: pos, insert: tokens });
    pos += child.length;
  }
  return changes;
}
function joinBlocks(before, after) {
  let changes = [{ from: before.end, to: after.start }];
  let close = [], open = [], posAfter = after.after, end = posAfter;
  let dBefore = before.depth, dAfter = after.depth, dMax = Math.max(dBefore, dAfter);
  for (let d = 1, canJoin = true; d < dMax; d++) {
    let pBefore = d < dBefore ? before.nthParent(dBefore - 1 - d) : null;
    let pAfter = d < dAfter ? after.nthParent(dAfter - 1 - d) : null;
    if (pBefore && pAfter && canJoin && (pBefore.start == pAfter.start || pAfter.end > after.end + (dAfter - d) && canAutoJoin(pBefore.tag, pAfter.tag))) ;
    else {
      let next = canJoin && pBefore && (pAfter || after).nextSibling;
      if (next && next.isPlot && canAutoJoin(pBefore.tag, next.tag)) {
        end++;
      } else {
        if (pBefore)
          close.push(Plot.End);
        if (pAfter) {
          if (pAfter.end > after.end + (dAfter - d))
            open.push(pAfter.tag);
          else
            end++;
        }
        canJoin = false;
      }
    }
  }
  if (open.length || close.length || end > posAfter)
    changes.push({ from: posAfter, to: end, insert: close.concat(open) });
  return changes;
}
function canAddMarkInRange(doc2, from, to, mark) {
  let found = false, type = mark instanceof Mark.Type ? mark : mark.type;
  doc2.iterate(from, to, (node) => {
    if (found || mark.isInSet(node.tag.marks))
      return false;
    if (doc2.schema.markAllowed(type, node.type))
      found = true;
    return true;
  });
  return found;
}
function canAutoJoin(a, b) {
  if (a.type != b.type)
    return false;
  let { autoJoin } = a.type.spec;
  return typeof autoJoin == "function" ? autoJoin(a, b) : !!autoJoin;
}
function autoJoinBlocks(state, tr) {
  if (!tr.changes)
    return tr;
  let changes = ChangeSet.create(state.doc, tr.changes), doc2 = changes.apply(state.doc);
  if (changes.empty)
    return tr;
  let append = [];
  let cursor = doc2.resolve(0), check = (pos) => {
    cursor = cursor.advance(pos - cursor.pos);
    let before = cursor.nodeBefore, after = cursor.nodeAfter;
    if (before && after && before.isPlot && before.isBlock && after.isPlot && canAutoJoin(before.tag, after.tag)) {
      let from = pos - 1, to = pos + 1;
      for (; ; ) {
        let last = before.lastChild, first2 = after.firstChild;
        if (!first2 || !last || first2.isLeaf || last.isLeaf || !canAutoJoin(last.tag, first2.tag) || first2.isInline)
          break;
        from--, to++;
        before = last;
        after = first2;
      }
      append.push({ from, to });
    }
  };
  changes.iterGaps(() => {
  }, (_fromA, _toA, fromB, toB) => {
    check(fromB);
    if (toB > fromB)
      check(toB);
  });
  if (!append.length)
    return { ...tr, changes };
  return Transaction.merge(state, tr, { changes: append, sequential: true });
}
const insertText = ({ state }, { from, to, insert, userEvent }) => {
  if (state.readOnly)
    return false;
  let { selection } = state;
  let isSel = from == selection.from && to == selection.to;
  let marks = isSel && state.sel.activeMarks || state.doc.resolve(from).marks(state.doc.resolve(to));
  return {
    changes: isSel ? selection.replaceWith(insert ? Leaf.text(insert, marks) : []) : { from, to, fit: insert ? [Leaf.text(insert, marks)] : [] },
    scrollIntoView: true,
    selection: (cx, changes) => {
      let found = changes.findInserted((t) => t.is(Leaf.Text) && t.param == insert);
      return GardSelection.near(cx, found == null ? changes.mapPos(to, 1) : found + insert.length, -1);
    },
    userEvent
  };
};
const insertLineBreak = ({ state }) => {
  if (state.readOnly)
    return false;
  let { doc: doc2, sel } = state;
  let brk = doc2.schema.lineBreak, parent = sel.from.parent.type;
  let insertBreak = brk && doc2.schema.canContain(parent, brk.type);
  if (!(insertBreak || parent.preserveWhitespace && sel.to.parent.start == sel.from.parent.start))
    return false;
  let insert = insertBreak ? brk.withMarks(state.sel.activeMarks) : Leaf.text("\n", state.sel.activeMarks);
  return {
    changes: state.selection.replaceWith(insert),
    selection: (cx, changes) => {
      let pos = changes.findInserted((t) => insertBreak ? t.type == brk.type : t.isText);
      return pos == null ? null : GardSelection.cursor(pos + 1, -1);
    },
    scrollIntoView: true,
    userEvent: insertBreak ? "insert.linebreak" : "input"
  };
};
const enter = ({ state }) => {
  if (state.readOnly)
    return false;
  return createTextblock(state) || enterInCode(state) || liftEmptyBlock(state) || splitTextblock(state);
};
const deleteUnit = ({ state }, dir) => {
  if (state.readOnly)
    return false;
  return deleteSelection(state) || (dir == "forward" ? joinForward(state) || deleteEmptyPlot(state, 1) || deleteForward(state) : joinListItems(state) || liftTextblock(state) || joinBackward(state) || deleteEmptyPlot(state, -1) || deleteBackward(state));
};
const deleteWord = ({ state }, dir) => {
  if (state.readOnly)
    return false;
  return deleteSelection(state) || (dir == "forward" ? joinForward(state) || deleteForward(state, true) || deleteEmptyPlot(state, 1) : joinListItems(state) || joinBackward(state) || deleteBackward(state, true) || deleteEmptyPlot(state, -1));
};
const deleteToLineEnd = (wg2, dir) => {
  if (wg2.state.readOnly)
    return false;
  let tr = deleteSelection(wg2.state), { selection } = wg2.state;
  if (tr)
    return tr;
  if (!(selection instanceof GardSelection.Text))
    return false;
  let end = wg2.moveToLineBoundary(selection, dir == "forward");
  if (!end || end.head == selection.head)
    return false;
  return {
    changes: dir == "forward" ? { from: selection.head, to: end.head, fit: [] } : { from: end.head, to: selection.head, fit: [] },
    scrollIntoView: true,
    userEvent: "delete." + dir
  };
};
const addToKillBuffer = /* @__PURE__ */ Transaction.Effect.define({ name: "addToKillBuffer" });
const killBuffer = /* @__PURE__ */ GardState.Field.define({
  name: "killBuffer",
  create() {
    return { content: [], active: false };
  },
  update(value, tr) {
    let add = tr.effects.find((e) => e.is(addToKillBuffer));
    if (add)
      return { content: value.active ? value.content.concat(add.value) : add.value, active: true };
    return !value.active || tr.annotation(Transaction.remote) || !(tr.docChanged || tr.selection) ? value : { content: value.content, active: false };
  }
});
function killText(state, from, to) {
  let add = addToKillBuffer.of(state.doc.slice(from, to));
  return state.field(killBuffer, false) ? [add] : [GardState.appendConfig.of(killBuffer), add];
}
const killToLineEnd = (wg2) => {
  let { state } = wg2, { selection } = state;
  if (state.readOnly || !(selection instanceof GardSelection.Text))
    return false;
  let end = wg2.moveToLineBoundary(selection, true);
  if (!end)
    return false;
  if (end.head > selection.head)
    return {
      changes: { from: selection.head, to: end.head, fit: [] },
      scrollIntoView: true,
      effects: killText(state, selection.head, end.head),
      userEvent: "delete.forward"
    };
  let join = joinForward(state);
  if (join) {
    let joinEnd;
    state.doc.iterate(state.sel.head.textblockParent.after, state.doc.length, (node, pos) => {
      if (joinEnd != null)
        return false;
      if (node.isPlot && node.isTextblock)
        joinEnd = pos + 1;
    });
    return Transaction.merge(state, join, {
      effects: joinEnd == null ? void 0 : killText(state, selection.head, joinEnd)
    });
  }
  let next = state.sel.head.nodeAfter;
  if (next)
    return {
      changes: { from: selection.head, to: selection.head + next.length, fit: [] },
      scrollIntoView: true,
      effects: killText(state, selection.head, selection.head + next.length),
      userEvent: "delete.forward"
    };
  return false;
};
const yankKilled = (wg2) => {
  let { state } = wg2, buffer = wg2.state.field(killBuffer, false);
  if (!buffer || !buffer.content.length || !(state.selection instanceof GardSelection.Text))
    return false;
  let { selection } = state;
  return {
    changes: state.selection.replaceWith(buffer.content),
    scrollIntoView: true,
    selection: (cx, changes) => GardSelection.near(cx, changes.mapPos(selection.from, 1), -1),
    userEvent: "input.yank"
  };
};
const deleteLine = (wg2) => {
  if (wg2.state.readOnly)
    return false;
  let tr = deleteSelection(wg2.state), { selection } = wg2.state;
  if (tr)
    return tr;
  if (!(selection instanceof GardSelection.Text))
    return false;
  let start = wg2.moveToLineBoundary(selection, false), end = wg2.moveToLineBoundary(selection, true);
  if (!start || !end || start.head >= end.head)
    return false;
  return {
    changes: { from: start.head, to: end.head, fit: [] },
    scrollIntoView: true,
    userEvent: "delete.line"
  };
};
const transposeChars = ({ state }) => {
  if (state.readOnly || !state.selection.isCursor)
    return false;
  let { sel } = state, head = state.selection.head;
  let before = sel.head.nodeBefore, after = sel.head.nodeAfter;
  if (!before || !before.is(Leaf.Text) || !after || !after.is(Leaf.Text))
    return false;
  let lenBefore = before.param.length - findClusterBreak(before.param, before.param.length, false);
  let lenAfter = findClusterBreak(after.param, 0);
  return {
    changes: [
      { from: head - lenBefore, to: head },
      { from: head + lenAfter, insert: [Leaf.text(before.param.slice(before.param.length - lenBefore), before.marks)] }
    ],
    selection: GardSelection.cursor(head + lenAfter, -1),
    scrollIntoView: true,
    userEvent: "transpose"
  };
};
const setTextblockType = ({ state }, tag) => {
  if (state.readOnly)
    return false;
  let changes = [], { schema } = state.doc;
  for (let block of selectedTextblocks(state)) {
    if (!block.tag.eq(tag) && block.parent && schema.canContain(block.parent.type, tag.type)) {
      changes.push({ from: block.before, to: block.before + 1, insert: [schema.withMarksFrom(block.tag, tag)] });
      changes = changes.concat(clearNonFitting(schema, block, tag.type));
    }
  }
  if (!changes.length)
    return false;
  return autoJoinBlocks(state, { changes: { correct: changes }, scrollIntoView: true, userEvent: "settype" });
};
const toggleMark = ({ state }, mark) => {
  if (state.readOnly)
    return false;
  let { selection, doc: doc2 } = state;
  if (selection instanceof GardSelection.Text && selection.empty) {
    let selMarks = selection.marks || state.sel.head.marks(), add = !mark.isInSet(selMarks);
    let newMarks = add ? mark.addToSet(selMarks) : mark.removeFromSet(selMarks);
    return {
      selection: GardSelection.Text.create({
        anchor: selection.anchor,
        headSide: selection.headSide,
        goalColumn: selection.goalColumn,
        marks: newMarks
      }),
      userEvent: add ? "mark.add" : "mark.remove"
    };
  } else if (selection.ranges.some((r) => canAddMarkInRange(doc2, r.from, r.to, mark))) {
    return {
      changes: selection.ranges.map((r) => ({ from: r.from, to: r.to, add: mark })),
      userEvent: "mark.add"
    };
  } else {
    return {
      changes: selection.ranges.map((r) => ({ from: r.from, to: r.to, remove: mark })),
      userEvent: "mark.remove"
    };
  }
};
const toggleEmphasis = (target) => toggleMark(target, Emphasis);
const toggleStrong = (target) => toggleMark(target, Strong);
const toggleUnderline = (target) => toggleMark(target, Underline);
const setAlignment = ({ state }, align) => {
  let { schema } = state.doc;
  if (state.readOnly || !schema.has(Alignment))
    return false;
  if (align == "start")
    align = null;
  if (align == "left" || align == "right")
    align = ltrAtCursor(state) == (align == "left") ? null : "end";
  let changes = [];
  for (let block of selectedTextblocks(state)) {
    let cur = block.tag.mark(Alignment);
    if (cur != align && schema.markAllowed(Alignment, block.type))
      changes.push(align ? { from: block.before, add: Alignment.of(align) } : { from: block.before, remove: Alignment.of(cur) });
  }
  if (!changes.length)
    return false;
  return {
    changes,
    userEvent: "mark.set.alignment"
  };
};
const setDirection = ({ state }, dir) => {
  let { schema } = state.doc;
  if (state.readOnly || !schema.has(Direction))
    return false;
  let changes = [];
  for (let block of selectedTextblocks(state)) {
    let cur = block.tag.mark(Direction);
    if (cur != dir && schema.markAllowed(Direction, block.type))
      changes.push(dir ? { from: block.before, add: Direction.of(dir) } : { from: block.before, remove: Direction.of(cur) });
  }
  if (!changes.length)
    return false;
  return {
    changes,
    userEvent: "mark.set.direction"
  };
};
function setSelection(selection) {
  return {
    selection,
    scrollIntoView: true,
    userEvent: "select"
  };
}
function ltrAtCursor(state) {
  let block = state.sel.head.textblockParent;
  return block ? state.textblockLTR(block.node) : state.textLTR;
}
function isForward(dir, state) {
  return dir == "forward" ? true : dir == "backward" ? false : dir == "right" == ltrAtCursor(state);
}
function asTextSel(sel, forward) {
  if (sel instanceof GardSelection.Text)
    return sel.directional ? sel : forward ? GardSelection.range(sel.from, sel.to) : GardSelection.range(sel.to, sel.from);
  let { from, to } = sel;
  return forward ? GardSelection.range(from, to) : GardSelection.range(to, from);
}
function extendSel(base, head) {
  return GardSelection.range(base.anchor, head.head, head.headSide, head.goalColumn);
}
const moveByUnit = ({ state }, { dir, extend }) => {
  let forward = isForward(dir, state), selection = asTextSel(state.selection, forward);
  if (!selection.empty && !extend) {
    let dir2 = forward ? -1 : 1;
    return setSelection(GardSelection.near(state, forward ? selection.to : selection.from, dir2, -dir2));
  } else {
    let next = selection.nextNormalCursor(state, forward);
    if (!next)
      return false;
    if (!extend) {
      let from = Math.min(selection.head, next.head), to = Math.max(selection.head, next.head);
      state.doc.iterate(from, to, (node, pos) => {
        if (node.type.isSelectable && state.isAtom(node.type))
          next = GardSelection.node(pos, node);
        if (node.isPlot && node.type.isolating && !(pos < from && pos + node.length > to))
          return false;
      });
    }
    return setSelection(extend ? extendSel(selection, next) : next);
  }
};
const moveByWord = ({ state }, { dir, extend }) => {
  let forward = dir == "right" == ltrAtCursor(state);
  let selection = asTextSel(state.selection, forward);
  let moved = selection.skipWord(state, forward);
  return moved ? setSelection(extend ? extendSel(selection, moved) : moved) : false;
};
function nextVertical(wg2, sel, forward, distance, allowNode) {
  let next = wg2.moveVertically(sel, forward, distance, allowNode);
  if (next)
    return next;
  let end = (forward ? GardSelection.atEnd : GardSelection.atStart)(wg2.state);
  return end.head == wg2.state.selection.head ? null : end;
}
const moveByLine = (wg2, { dir, extend }) => {
  let { state } = wg2, { selection } = state, forward = dir == "down";
  if (selection instanceof GardSelection.Node) {
    let next = !extend && GardSelection.near(state, forward ? selection.to : selection.from, forward ? -1 : 1);
    if (next && !state.doc.resolve(next.head).parent.node.inlineContent)
      return setSelection(GardSelection.cursor(next.head, next.headSide, selection.goalColumn));
    selection = GardSelection.cursor(forward ? selection.to : selection.from, void 0, selection.goalColumn);
  } else {
    selection = asTextSel(state.selection, forward);
  }
  let moved = nextVertical(wg2, selection, forward, void 0, !extend);
  return moved ? setSelection(extend ? extendSel(selection, moved) : moved) : false;
};
function pageHeight(wg2) {
  let marginTop = 0, marginBottom = 0;
  for (let source of wg2.state.facet(wg2.constructor.coveredMargins)) {
    let margins = source(wg2);
    if (margins?.top)
      marginTop = Math.max(margins?.top, marginTop);
    if (margins?.bottom)
      marginBottom = Math.max(margins?.bottom, marginBottom);
  }
  return Math.max(10, Math.min(wg2.scrollDOM.clientHeight - marginTop - marginBottom, (wg2.dom.ownerDocument.defaultView || window).innerHeight) - 10);
}
const moveByPage = (wg2, { dir, extend }) => {
  let { state } = wg2, forward = dir == "down", selection = asTextSel(state.selection, forward);
  let moved = selection.empty || extend ? nextVertical(wg2, selection, forward, pageHeight(wg2), !extend) : forward ? GardSelection.cursor(selection.to, -1) : GardSelection.cursor(selection.from, 1);
  return moved ? setSelection(extend ? extendSel(selection, moved) : moved) : false;
};
const moveToLineSide = (wg2, { dir, extend }) => {
  let forward = isForward(dir, wg2.state), selection = asTextSel(wg2.state.selection, forward);
  let pos = wg2.moveToLineBoundary(selection, forward);
  return pos ? setSelection(extend ? extendSel(selection, pos) : pos) : extend || selection.empty ? false : setSelection(GardSelection.near(wg2.state, forward ? selection.to : selection.from, forward ? -1 : 1));
};
const moveToTextblockSide = (wg2, { dir, extend }) => {
  let { state } = wg2, block = state.sel.head.textblockParent;
  if (!block)
    return false;
  let forward = isForward(dir, wg2.state);
  let pos = forward ? GardSelection.atEnd(state, block) : GardSelection.atStart(state, block);
  return setSelection(extend ? extendSel(asTextSel(wg2.state.selection, forward), pos) : pos);
};
const moveToDocSide = (target, { side, extend }) => {
  let { state } = target;
  let pos = side == "start" ? GardSelection.atStart(state) : GardSelection.atEnd(state);
  if (state.selection.empty && pos.head == state.selection.head)
    return false;
  return setSelection(extend ? extendSel(asTextSel(state.selection, side == "end"), pos) : pos);
};
const selectAll = ({ state }) => {
  return {
    selection: GardSelection.range(0, state.doc.length),
    userEvent: "select.all"
  };
};
const undo$1 = () => false;
const redo$1 = () => false;
const Menu = /* @__PURE__ */ (function(Menu2) {
  let Item;
  (function(Item2) {
    class Base {
      select;
      enable;
      updateFor;
      parent;
      rank;
      description;
      extension;
      constructor(spec) {
        this.select = spec.select;
        this.enable = spec.enable;
        this.updateFor = spec.updateFor;
        this.parent = spec.parent;
        this.rank = spec.rank == null ? 100 : Math.max(0, Math.min(100, spec.rank));
        this.description = spec.description;
        let src = Menu2.Item.source.of(this);
        this.extension = this.parent ? [src, this.parent] : src;
      }
      toString() {
        return "Menu.Item";
      }
    }
    Item2.Base = Base;
    Item2.source = GardState.Facet.define({ name: "menuItem" });
  })(Item = Menu2.Item || (Menu2.Item = {}));
  class Button extends Item.Base {
    spec;
    label;
    run;
    active;
    constructor(spec) {
      super(spec);
      this.spec = spec;
      this.run = spec.run;
      this.active = spec.active;
      this.label = spec.label;
    }
    static define(spec) {
      return new Button(spec);
    }
    configure(spec) {
      return new Button({ ...this.spec, ...spec });
    }
  }
  Menu2.Button = Button;
  (function(Button2) {
    function toggleMark$1(config) {
      let { mark, parent, rank, description, label } = config;
      return Menu2.Button.define({
        run: Command.bind(toggleMark, mark),
        active(state) {
          let { selection } = state;
          if (selection.isCursor)
            return !!mark.isInSet(state.sel.activeMarks);
          else
            return !selection.ranges.some((r) => canAddMarkInRange(state.doc, r.from, r.to, mark));
        },
        enable: (s) => !s.readOnly,
        parent,
        rank,
        description,
        label
      });
    }
    Button2.toggleMark = toggleMark$1;
  })(Button = Menu2.Button || (Menu2.Button = {}));
  class CustomControl extends Item.Base {
    spec;
    render;
    setEnabled;
    constructor(spec) {
      super(spec);
      this.spec = spec;
      this.render = spec.render;
      this.setEnabled = spec.setEnabled;
    }
    static define(spec) {
      return new CustomControl(spec);
    }
    configure(spec) {
      return new CustomControl({ ...this.spec, ...spec });
    }
  }
  Menu2.CustomControl = CustomControl;
  class Group {
    spec;
    margin;
    parent;
    rank;
    content;
    overflow;
    extension;
    constructor(spec) {
      this.spec = spec;
      this.margin = !!spec.margin;
      this.extension = Item.source.of(this);
      this.parent = spec.parent;
      this.rank = spec.rank == null ? 100 : Math.max(0, Math.min(100, spec.rank));
      this.content = spec.content;
      this.overflow = spec.overflow;
    }
    static define(spec = {}) {
      return new Group(spec);
    }
    template(...content) {
      return Template.new(this, content.length ? content : ["..."]);
    }
    toString() {
      return "Menu.Group";
    }
  }
  Menu2.Group = Group;
  (function(Group2) {
    Group2.top = Group2.define();
    Group2.commands = Group2.define({ parent: Group2.top, rank: 30 });
    Group2.inline = Group2.define({ parent: Group2.top, rank: 50, margin: true, overflow: { at: 5 } });
    Group2.block = Group2.define({ parent: Group2.top, rank: 70, margin: true });
    Group2.insert = Group2.define({ parent: Group2.top, rank: 90, margin: true });
  })(Group = Menu2.Group || (Menu2.Group = {}));
  class Submenu extends Item.Base {
    spec;
    label;
    defaultLabel;
    arrow;
    width;
    content;
    constructor(spec) {
      super(spec);
      this.spec = spec;
      this.label = spec.label;
      this.defaultLabel = spec.defaultLabel;
      this.arrow = spec.arrow !== false;
      this.width = spec.width;
      this.content = spec.content;
    }
    static define(spec) {
      return new Submenu(spec);
    }
    configure(spec) {
      return new Submenu({ ...this.spec, ...spec });
    }
    template(...content) {
      return Template.new(this, content.length ? content : ["..."]);
    }
  }
  Menu2.Submenu = Submenu;
  (function(Submenu2) {
    class Resolved {
      item;
      content;
      constructor(item, content) {
        this.item = item;
        this.content = content;
      }
      static new(item, content) {
        return new Resolved(item, content);
      }
    }
    Submenu2.Resolved = Resolved;
    Submenu2.textblockStyle = Menu2.Submenu.define({
      defaultLabel: phrases.ref("block_style"),
      description: phrases.ref("block_style"),
      parent: Group.top,
      rank: 10,
      width: 10
    });
  })(Submenu = Menu2.Submenu || (Menu2.Submenu = {}));
  class Template {
    item;
    content;
    parent;
    rank;
    constructor(item, content) {
      this.item = item;
      this.content = content;
      this.parent = item.parent ?? null;
      this.rank = item.rank ?? 100;
    }
    static new(item, content = []) {
      return new Template(item, content);
    }
  }
  Menu2.Template = Template;
  const defaultOverflow = Submenu.define({
    label: {
      icon: "M57 77a8 8 0 1 1-16 0 8 8 0 0 1 16 0m0-26a8 8 0 1 1-16 0 8 8 0 0 1 16 0m0-26a8 8 0 1 1-16 0 8 8 0 0 1 16 0"
    },
    description: phrases.ref("overflow_more"),
    arrow: false
  });
  function resolve(items, template = Group.top.template(), suppress) {
    let used = /* @__PURE__ */ new Map();
    if (suppress)
      for (let item of suppress)
        used.set(item, 2);
    function scan(template2) {
      used.set(template2.item, 1);
      for (let child of template2.content) {
        if (child instanceof Template)
          scan(child);
        else if (typeof child != "string")
          used.set(child, 1);
      }
    }
    function margin(target) {
      if (target.length && target[target.length - 1] !== "|")
        target.push("|");
    }
    function resolve2(template2, content, target, fromTemplate) {
      if (template2 instanceof Template) {
        resolve2(template2.item, template2.content, target, true);
      } else {
        let wasUsed = used.get(template2);
        if (fromTemplate ? wasUsed == 2 : wasUsed != null)
          return;
        used.set(template2, 2);
        if (template2 instanceof Submenu || template2 instanceof Group) {
          if (template2 instanceof Group && template2.margin)
            margin(target);
          let inner = [];
          for (let elt of content || template2.content || ["..."]) {
            if (elt === "...") {
              let found = items.filter((i) => i.parent == template2);
              for (let item of found.sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100)))
                resolve2(item, null, inner, false);
            } else {
              resolve2(elt, null, inner, fromTemplate);
            }
          }
          if (inner.length) {
            if (template2 instanceof Submenu) {
              if (inner[inner.length - 1] === "|")
                inner.pop();
              if (inner.length)
                target.push(Submenu.Resolved.new(template2, inner));
            } else {
              if (template2.overflow && inner.length > template2.overflow.at) {
                let overflow = Submenu.Resolved.new(template2.overflow.wrap || defaultOverflow, inner.slice(template2.overflow.at - 1).filter((e) => e != "|"));
                inner.length = template2.overflow.at - 1;
                inner.push(overflow);
              }
              for (let elt of inner)
                target.push(elt);
            }
          }
          if (template2 instanceof Group && template2.margin)
            margin(target);
        } else {
          target.push(template2);
        }
      }
    }
    let top2 = [];
    if (Array.isArray(template)) {
      for (let elt of template)
        scan(elt);
      for (let elt of template)
        resolve2(elt, null, top2, true);
    } else {
      scan(template);
      resolve2(template, null, top2, true);
    }
    if (top2.length && top2[top2.length - 1] === "|")
      top2.pop();
    return top2;
  }
  Menu2.resolve = resolve;
  return Menu2;
})({});
const fromHistory = /* @__PURE__ */ Transaction.Effect.define({
  name: "fromHistory",
  map(value, change) {
    return {
      side: value.side,
      startDoc: change.apply(value.startDoc),
      rest: !value.rest ? null : value.rest.addMapping(change, value.startDoc)
    };
  }
});
const historyConfig = /* @__PURE__ */ GardState.Facet.define({
  name: "historyConfig",
  combine(configs) {
    return GardState.Facet.combineConfig(configs, {
      minDepth: 100,
      newGroupDelay: 500,
      joinToEvent: (_t, isAdjacent2) => isAdjacent2
    }, {
      minDepth: Math.max,
      newGroupDelay: Math.min,
      joinToEvent: (a, b) => (tr, adj) => a(tr, adj) || b(tr, adj)
    });
  }
});
const historyField_ = /* @__PURE__ */ GardState.Field.define({
  name: "history",
  create() {
    return new HistoryState(null, null);
  },
  update(state, tr) {
    let config = tr.state.facet(historyConfig);
    let fromHist = tr.effects.find((e) => e.is(fromHistory));
    if (fromHist) {
      let { side, rest } = fromHist.value, event2 = eventFromTransaction(tr);
      let other = side == 0 ? state.undone : state.done;
      if (event2)
        other = new Branch(event2.changes, event2.effects, null, tr.startState.selection, other);
      return new HistoryState(side == 0 ? rest : other, side == 0 ? other : rest);
    }
    let isolate = tr.annotation(history.isolate);
    if (isolate == true || isolate == "before")
      state = state.isolate();
    if (tr.annotation(Transaction.addToHistory) === false)
      return tr.changes.empty ? state : new HistoryState(state.done && state.done.addMapping(tr.changes, tr.startState.doc), state.undone && state.undone.addMapping(tr.changes, tr.startState.doc), state.prevTime, state.prevUserEvent);
    let event = eventFromTransaction(tr);
    let time = tr.annotation(Transaction.time), userEvent = tr.annotation(Transaction.userEvent);
    if (event)
      state = state.addChanges(event, time, userEvent, config, tr);
    if (isolate == true || isolate == "after")
      state = state.isolate();
    return state.clip(config.minDepth);
  },
  toJSON(value, state) {
    let mkJSON = (value2) => {
      let events = [];
      for (let cur = value2; cur; cur = cur.next)
        events.push({ changes: cur.changes.toJSON(), selection: cur.startSelection.toJSON(state) });
      return events;
    };
    return {
      done: mkJSON(value.done = value.done && value.done.resolveFully(state.config)),
      undone: mkJSON(value.undone = value.undone && value.undone.resolveFully(state.config))
    };
  },
  fromJSON(json, state) {
    if (!json || !Array.isArray(json.done) || !Array.isArray(json.undone))
      throw new RangeError("Invalid history JSON");
    let buildBranch = (json2) => {
      let result = null;
      for (let i = json2.length - 1; i >= 0; i--)
        result = new Branch(ChangeSet.fromJSON(state.schema, json2[i].changes), none$1, null, GardSelection.fromJSON(state, json2[i].selection), result);
      return result;
    };
    return new HistoryState(buildBranch(json.done), buildBranch(json.undone));
  }
});
function history(config = {}) {
  return [
    historyField_,
    historyConfig.of(config),
    Command.handler(undo$1, undo),
    Command.handler(redo$1, redo),
    undoButton,
    redoButton
  ];
}
history = /* @__PURE__ */ (function(history2) {
  history2.field = historyField_;
  history2.isolate = Transaction.Annotation.define("historyIsolate");
  history2.invertedEffects = GardState.Facet.define({
    name: "invertedEffects"
  });
  return history2;
})(history);
const undo = ({ state }) => {
  let historyState = state.field(historyField_, false);
  if (state.readOnly || !historyState)
    return false;
  return historyState.pop(0, state);
};
const redo = ({ state }) => {
  let historyState = state.field(historyField_, false);
  if (state.readOnly || !historyState)
    return false;
  return historyState.pop(1, state);
};
function depth(branch) {
  return branch ? branch.depth : 0;
}
const undoDepth = (state) => depth(state.field(historyField_, false)?.done);
const redoDepth = (state) => depth(state.field(historyField_, false)?.undone);
class Branch {
  changes;
  effects;
  mapped;
  startSelection;
  next;
  depth;
  constructor(changes, effects, mapped, startSelection, next) {
    this.changes = changes;
    this.effects = effects;
    this.mapped = mapped;
    this.startSelection = startSelection;
    this.next = next;
    this.depth = depth(next) + 1;
  }
  addChanges(changes, effects) {
    return new Branch(changes.compose(this.changes), conc(Transaction.Effect.mapEffects(effects, this.changes), this.effects), null, this.startSelection, this.next);
  }
  resolve(config) {
    if (!this.mapped)
      return this;
    let { mapped: { change, doc: doc2 }, next } = this;
    let { a: mappedMapping, b: mappedChanges } = ChangeSet.transform(doc2, change, this.changes);
    if (next)
      next = next.addMapping(mappedMapping, next.mapped ? null : this.changes.apply(doc2));
    if (mappedChanges.empty && !this.effects.length)
      return next && next.resolve(config);
    let selDoc, selCx2 = {
      get doc() {
        return selDoc || (selDoc = mappedChanges.apply(change.apply(doc2)));
      },
      config
    };
    return new Branch(mappedChanges, Transaction.Effect.mapEffects(this.effects, change), null, this.startSelection.map(mappedMapping, selCx2), next);
  }
  resolveFully(config) {
    let stack = [];
    for (let head = this; head; head = head.next) {
      head = head.resolve(config);
      if (!head)
        break;
      stack.push(head);
    }
    let result = null;
    for (let i = stack.length - 1; i >= 0; i--) {
      let next = stack[i];
      if (next.next == result)
        result = next;
      else
        result = new Branch(next.changes, next.effects, null, next.startSelection, result);
    }
    return result;
  }
  addMapping(change, startDoc) {
    return new Branch(this.changes, this.effects, this.mapped ? { change: this.mapped.change.compose(change), doc: this.mapped.doc } : { change, doc: startDoc }, this.startSelection, this.next);
  }
  clip(depth2) {
    let stack = [];
    for (let i = 0, cur = this; i < depth2 && cur; i++, cur = cur.next)
      stack.push(cur);
    let result = null;
    for (let i = stack.length - 1; i >= 0; i--) {
      let event = stack[i];
      result = new Branch(event.changes, event.effects, event.mapped, event.startSelection, result);
    }
    return result;
  }
}
function eventFromTransaction(tr) {
  let effects = none$1;
  for (let invert of tr.startState.facet(history.invertedEffects)) {
    let result = invert(tr);
    if (result.length)
      effects = effects.concat(result);
  }
  if (!effects.length && tr.changes.empty)
    return null;
  return { changes: tr.changes.invert(tr.startState.doc), effects };
}
function isAdjacent(a, b) {
  let ranges2 = [], isAdjacent2 = false;
  a.iterChangedRanges((f, t) => ranges2.push(f, t));
  b.iterChangedRanges((_f, _t, f, t) => {
    for (let i = 0; i < ranges2.length; ) {
      let from = ranges2[i++], to = ranges2[i++];
      if (t >= from && f <= to)
        isAdjacent2 = true;
    }
  });
  return isAdjacent2;
}
function conc(a, b) {
  return !a.length ? b : !b.length ? a : a.concat(b);
}
const none$1 = [];
const joinableUserEvent = /^(input\.type|delete)($|\.)/;
class HistoryState {
  done;
  undone;
  prevTime;
  prevUserEvent;
  constructor(done, undone, prevTime = 0, prevUserEvent = void 0) {
    this.done = done;
    this.undone = undone;
    this.prevTime = prevTime;
    this.prevUserEvent = prevUserEvent;
  }
  isolate() {
    return this.prevTime ? new HistoryState(this.done, this.undone) : this;
  }
  addChanges(event, time, userEvent, config, tr) {
    let done = this.done && this.done.resolve(tr.startState.config);
    if (done && !done.changes.empty && (!userEvent || joinableUserEvent.test(userEvent) || tr.annotation(Transaction.appended)) && (time - this.prevTime < config.newGroupDelay && config.joinToEvent(tr, isAdjacent(done.changes, event.changes)) || userEvent == "input.type.compose")) {
      done = done.addChanges(event.changes, event.effects);
    } else {
      done = new Branch(event.changes, event.effects, null, tr.startState.selection, done);
    }
    return new HistoryState(done, null, time, userEvent);
  }
  pop(side, state) {
    let branch = side == 0 ? this.done : this.undone;
    if (!branch || !(branch = branch.resolve(state.config)))
      return false;
    return {
      changes: branch.changes,
      selection: branch.startSelection,
      effects: branch.effects.concat(fromHistory.of({ side, startDoc: branch.changes.apply(state.doc), rest: branch.next })),
      userEvent: side == 0 ? "undo" : "redo",
      scrollIntoView: true
    };
  }
  clip(minDepth) {
    let max = minDepth * 1.3;
    let done = depth(this.done) > max ? this.done.clip(minDepth) : this.done;
    let undone = depth(this.undone) > max ? this.undone.clip(minDepth) : this.undone;
    if (done != this.done || undone != this.undone)
      return new HistoryState(done, undone, this.prevTime, this.prevUserEvent);
    return this;
  }
}
const undoButton = /* @__PURE__ */ (() => Menu.Button.define({
  run: undo,
  label: {
    icon: "M69 90c9-16 10-41-24-40v20l-30-30 30-30v19c42-1 46 37 24 61z"
  },
  description: phrases.ref("undo"),
  enable: (s) => !s.readOnly && undoDepth(s) > 0,
  parent: Menu.Group.commands,
  rank: 10
}))();
const redoButton = /* @__PURE__ */ (() => Menu.Button.define({
  run: redo,
  label: {
    icon: "M55 29v-19l30 30-30 30v-20c-35-1-33 24-24 40-22-24-17-62 24-61z"
  },
  description: phrases.ref("redo"),
  enable: (s) => !s.readOnly && redoDepth(s) > 0,
  parent: Menu.Group.commands,
  rank: 20
}))();
function addUpdated(sections, updated) {
  let result = [];
  let j = 0, [uFrom, uTo] = updated.length ? [updated[j++], updated[j++]] : [1e9, 1e9];
  for (let i = 0, pos = 0; i < sections.length; ) {
    let len = sections[i++], ins = sections[i++];
    if (ins == -1) {
      let end = pos + len;
      while (uFrom < end) {
        if (uTo > pos) {
          if (uFrom > pos)
            addSection(result, uFrom - pos, -1);
          addSection(result, Math.min(uTo, end) - Math.max(pos, uFrom), -2);
          pos = uTo;
        }
        if (uTo >= end)
          break;
        if (j == updated.length) {
          uFrom = uTo = 1e9;
          break;
        }
        uFrom = updated[j++];
        uTo = updated[j++];
      }
      if (pos < end)
        addSection(result, end - pos, -1);
      pos = end;
    } else {
      addSection(result, len, ins);
      pos += len;
    }
  }
  return result;
}
function addSection(sections, len, ins) {
  let last = sections.length - 1;
  if (last >= 0) {
    let lastIns = sections[last];
    if (lastIns >= 0 && ins >= 0) {
      sections[last - 1] += len;
      sections[last] += ins;
      return;
    }
    if (lastIns < 0 && lastIns == ins) {
      sections[last - 1] += len;
      return;
    }
  }
  sections.push(len, ins);
}
function separateChange(changes, fromB, toB) {
  let result = [];
  let lenI = -1, dLen = 0;
  for (let posB = 0, i = 0; i < changes.length; ) {
    let len = changes[i++], ins = changes[i++], endB = posB + (ins < 0 ? len : ins);
    if (fromB >= endB || toB <= posB) {
      result.push(len, ins);
    } else {
      if (ins >= 0) {
        if (posB < fromB || endB > toB)
          return null;
        dLen = len - ins;
      }
      if (posB < fromB)
        result.push(fromB - posB, ins);
      if (lenI < 0) {
        lenI = result.length;
        result.push(0, toB - fromB);
      }
      if (endB > toB)
        result.push(endB - toB, ins);
    }
    posB = endB;
  }
  if (lenI < 0)
    result.push(0, toB - fromB);
  else
    result[lenI] = toB - fromB + dLen;
  return result;
}
function isEmpty(changes) {
  return changes.length == 0 || changes.length == 2 && changes[1] == -1;
}
function addRange(ranges2, from, to) {
  let last;
  if (!ranges2.length || (last = ranges2[ranges2.length - 1]) < from) {
    ranges2.push(from, to);
  } else if (last == from) {
    ranges2[ranges2.length - 1] = to;
  } else {
    let i = findAbove(ranges2, 0, from) & -2, j = i;
    if (j && ranges2[j - 1] == from) {
      j -= 2;
      from = ranges2[j];
    }
    while (i < ranges2.length && ranges2[i] <= to) {
      from = Math.min(from, ranges2[i++]);
      to = Math.max(to, ranges2[i++]);
    }
    ranges2.splice(j, i - j, from, to);
  }
}
function joinRanges(ranges2) {
  if (ranges2.length == 1)
    return ranges2[0];
  let result = [], index = ranges2.map(() => 0);
  for (; ; ) {
    let minI = -1, minFrom = -1;
    for (let i = 0; i < ranges2.length; i++) {
      let idx2 = index[i], set2 = ranges2[i];
      if (idx2 < set2.length && (minI < 0 || set2[idx2] < minFrom)) {
        minI = i;
        minFrom = set2[idx2];
      }
    }
    if (minI < 0)
      return result;
    let idx = index[minI], set = ranges2[minI];
    addRange(result, set[idx], set[idx + 1]);
    index[minI] += 2;
  }
}
var Mark_ = Mark;
class Widget {
  value;
  constructor(type, value) {
    this.value = value;
    this.type = type;
  }
  static new(type, value) {
    return new Widget(type, value);
  }
  eq(other) {
    return other instanceof Widget && other.type == this.type && this.type.eq(this.value, other.value);
  }
  static define(spec) {
    return Widget.Type.new(spec);
  }
  static create(spec) {
    return Widget.Type.new(spec).of(null);
  }
  type;
  render(wg2) {
    return this.type.render(this.value, wg2);
  }
  get hasContent() {
    return false;
  }
}
Widget = /* @__PURE__ */ (function(Widget2) {
  class Type {
    render;
    eq;
    propagateEvent;
    connect;
    disconnect;
    inFlow;
    editable;
    constructor(render, eq, propagateEvent, connect, disconnect, inFlow, editable) {
      this.render = render;
      this.eq = eq;
      this.propagateEvent = propagateEvent;
      this.connect = connect;
      this.disconnect = disconnect;
      this.inFlow = inFlow;
      this.editable = editable;
    }
    static new(spec) {
      let prop = spec.propagateEvent;
      let propEvent = typeof prop == "function" ? prop : prop == null ? () => true : () => prop;
      return new Type(spec.render, spec.eq || ((a, b) => a === b), propEvent, spec.connect ?? null, spec.disconnect ?? null, spec.inFlow !== false, spec.editable === true);
    }
    of(value) {
      return Widget2.new(this, value);
    }
  }
  Widget2.Type = Type;
  Widget2.text = Widget2.define({
    render: (s) => document.createTextNode(s)
  });
  Widget2.editableText = Widget2.define({
    render: (s) => document.createTextNode(s)
  });
  Widget2.img = Widget2.create({
    render() {
      let img = document.createElement("img");
      img.className = "wg-buffer";
      img.alt = "";
      return img;
    },
    editable: true
  });
  Widget2.blockImg = Widget2.create({
    render() {
      let img = document.createElement("img");
      img.className = "wg-blockBuffer";
      img.alt = "";
      return img;
    },
    editable: true
  });
  Widget2.br = Widget2.create({
    render() {
      return document.createElement("br");
    },
    editable: true
  });
  return Widget2;
})(Widget);
const Decoration = /* @__PURE__ */ (function(Decoration2) {
  (function(Tag) {
    function shape(type, shape2, config) {
      let tp = Node.Type.get(type);
      let shapeFunc = typeof shape2 == "function" ? memo((tag) => shape2(tag)) : () => shape2;
      let atom = typeof shape2 == "function" ? config?.atom : !shape2.hasContent;
      let ext = tagShape.of({ type: tp, shape: shapeFunc });
      if (tp.isPlot && atom != null)
        ext = [ext, GardState.isAtom.of([tp, atom])];
      return ext;
    }
    Tag.shape = shape;
    (function(shape_1) {
      function derived(type, shape2, config) {
        let tp = Node.Type.get(type);
        let ext = tagShape.derive((state) => {
          let s = shape2(state);
          return { type: tp, shape: typeof s == "function" ? memo(s) : () => s };
        });
        let atom = config?.atom;
        if (tp.isPlot && atom != null)
          ext = [ext, GardState.isAtom.of([tp, atom])];
        return ext;
      }
      shape_1.derived = derived;
    })(shape = Tag.shape || (Tag.shape = {}));
    function wrapper(type, wrapper2, options) {
      if (!wrapper2.hasContent)
        throw new Error("Wrapper elements should have a content hole");
      return tagWrapper.of({
        type: Node.Type.get(type),
        elt: wrapper2,
        target: options && options.target ? Elt.Selector.parse(options.target) : null
      });
    }
    Tag.wrapper = wrapper;
    function getPlace(place) {
      return place == "before" ? 0 : place == "after" ? 1 : place == "end" ? 3 : 2;
    }
    function widget(type, place, widget2) {
      return tagWidget.of({
        type: Node.Type.get(type),
        place: getPlace(place),
        widget: typeof widget2 == "function" ? memo(widget2) : widget2
      });
    }
    Tag.widget = widget;
    (function(widget_1) {
      function derived(type, place, widget2) {
        let tp = Node.Type.get(type);
        let p = getPlace(place);
        return tagWidget.derive((state) => {
          let w = widget2(state);
          return {
            type: tp,
            place: p,
            widget: typeof w == "function" ? memo(w) : w
          };
        });
      }
      widget_1.derived = derived;
    })(widget = Tag.widget || (Tag.widget = {}));
    function attribute(type, attr, value, options) {
      let tp = Node.Type.get(type);
      return tagAttribute.of({
        type: tp,
        attr,
        value: typeof value == "string" ? () => value : value,
        target: options?.target ? Elt.Selector.parse(options.target) : null
      });
    }
    Tag.attribute = attribute;
  })(Decoration2.Tag || (Decoration2.Tag = {}));
  (function(Mark2) {
    function shape(type, shape2) {
      if (type instanceof Mark_)
        type = type.type;
      if (type.spanning && !("element" in shape2))
        throw new Error("Spanning marks must have an element shape");
      return markShape.of({ type, modified: Mark_.Type.define(type.name, { ...type.spec, shape: shape2 }) });
    }
    Mark2.shape = shape;
  })(Decoration2.Mark || (Decoration2.Mark = {}));
  class Point {
    constructor() {
    }
    static widget(widget, options) {
      return new WidgetDecoration(widget, options?.side || 0, options && "trackMode" in options ? options.trackMode : "around");
    }
    static attributes(attrs, options) {
      return new AttributeDecoration(Attributes.read(attrs), options?.target ? Elt.Selector.parse(options.target) : null);
    }
    static shape(shape) {
      return new ShapeDecoration(shape);
    }
    static wrapper(wrapper, spec) {
      if (!wrapper.hasContent)
        throw new Error("Wrapper decoration elements must have a content hole");
      return new WrapperDecoration(wrapper, spec?.target ? Elt.Selector.parse(spec.target) : null);
    }
    static source = GardState.Facet.define({
      name: "pointDecorations",
      combine: (sources) => sources.concat(nodeSelection)
    });
    static set(source) {
      return PointSet.create(source);
    }
    static none = PointSet.empty;
  }
  Decoration2.Point = Point;
  class Range {
    query;
    scope;
    inc;
    constructor(spec) {
      let { query, inclusive } = spec;
      this.query = query || null;
      this.scope = spec.scope == "inlineatom" ? 2 : spec.scope == "all" ? 4 : 1;
      this.inc = inclusive === "start" ? 1 : inclusive === "end" ? 2 : inclusive ? 1 | 2 : 0;
    }
    get inclusiveStart() {
      return (this.inc & 1) > 0;
    }
    get inclusiveEnd() {
      return (this.inc & 2) > 0;
    }
    static wrapper(tagName, spec) {
      return new WrapperRangeDecoration(tagName, spec);
    }
    static attribute(attr, value, options = {}) {
      return new AttributeRangeDecoration(attr, value, options);
    }
    static source = GardState.Facet.define({ name: "rangeDecorations" });
    static set(source) {
      return RangeSet.create(source);
    }
    static none = RangeSet.empty;
  }
  Decoration2.Range = Range;
  return Decoration2;
})({});
const tagShape = /* @__PURE__ */ GardState.Facet.define({
  name: "tagShape",
  combine: (shapes) => new Map(shapes.map((s) => [s.type, s.shape]).reverse())
});
const tagWrapper = /* @__PURE__ */ GardState.Facet.define({ name: "tagWrapper" });
const tagWidget = /* @__PURE__ */ GardState.Facet.define({ name: "tagWidget" });
const tagAttribute = /* @__PURE__ */ GardState.Facet.define({ name: "tagAttribute" });
const markShape = /* @__PURE__ */ GardState.Facet.define({
  name: "markShape",
  combine: (shapes) => new Map(shapes.map((s) => [s.type, s.modified]).reverse())
});
function memo(f) {
  let map = /* @__PURE__ */ new WeakMap();
  return (arg) => {
    let found = map.get(arg);
    if (found === void 0)
      map.set(arg, found = f(arg));
    return found;
  };
}
function addMarkAttributes(overrides, shape, tag) {
  let attrs;
  for (let mark of tag.marks) {
    let type = overrides.get(mark.type) || mark.type;
    if (type.attribute && (mark.spanning || !tag.isText)) {
      let { get, target } = type.attribute;
      let markAttrs = get(mark.value);
      if (markAttrs.length) {
        if (target && shape instanceof Elt)
          shape = shape.addAttrs(markAttrs, target);
        else
          attrs = attrs ? Attributes.merge(attrs, markAttrs) : markAttrs;
      }
    }
  }
  return attrs ? addAttrs(shape, attrs, tag.type.isInline) : shape;
}
function addAttrs(shape, attrs, inline) {
  return shape instanceof Elt ? shape.addAttrs(attrs) : Elt.create(inline ? "span" : "div", attrs, [shape]);
}
function applyDeco(shape, deco, tag) {
  if (deco instanceof AttributeDecoration) {
    return deco.selector && shape instanceof Elt ? shape.addAttrs(deco.attrs, deco.selector) : addAttrs(shape, deco.attrs, tag.type.isInline);
  } else if (deco instanceof WrapperDecoration) {
    return deco.selector && shape instanceof Elt ? shape.wrap(deco.elt, deco.selector) : deco.elt.fill([shape]);
  }
  return shape;
}
const baseTagShape = /* @__PURE__ */ memo((tag) => {
  return tag.is(Leaf.Text) ? Widget.editableText.of(tag.param) : tag.type.shape.create(tag.param);
});
function renderMarks(state, marks, around) {
  let markShapes = state.facet(markShape);
  let result = addMarkAttributes(markShapes, Elt.create("span", Attributes.none, [around]), Leaf.text(around, marks));
  for (let i = marks.length - 1; i >= 0; i--) {
    let mark = marks[i], shape = markShapes.get(mark.type);
    if (shape)
      mark = shape.of(mark.value);
    if (mark.type.element)
      result = renderMarkWrapper(mark).fill([result]);
  }
  return result.toDOM();
}
class AttributeRangeDecoration extends Decoration.Range {
  attribute;
  value;
  constructor(attribute, value, options) {
    super(options);
    this.attribute = attribute;
    this.value = value;
  }
  eq(other) {
    return this == other || other instanceof AttributeRangeDecoration && other.attribute == this.attribute && other.value == this.value && other.inc == this.inc;
  }
}
class WrapperRangeDecoration extends Decoration.Range {
  elt;
  rank;
  spanning;
  constructor(element, spec) {
    super(spec);
    let { attributes } = spec;
    this.rank = Math.max(0, Math.min(spec.rank ?? 100));
    this.spanning = spec.spanning !== false;
    this.elt = Elt.create(element, attributes ? Attributes.read(attributes) : Attributes.none, Elt.hole);
  }
  eq(other) {
    return this == other || other instanceof WrapperRangeDecoration && other.elt.eq(this.elt) && other.rank == this.rank && other.spanning == this.spanning && other.inc == this.inc;
  }
}
class ShapeDecoration extends Decoration.Point {
  shape;
  constructor(shape) {
    super();
    this.shape = shape;
  }
  eq(other) {
    return this == other || other instanceof ShapeDecoration && other.shape.eq(this.shape);
  }
  get trackMode() {
    return "after";
  }
  get side() {
    return 1e9;
  }
}
class WidgetDecoration extends Decoration.Point {
  widget;
  side;
  trackMode;
  constructor(widget, side, trackMode) {
    super();
    this.widget = widget;
    this.side = side;
    this.trackMode = trackMode;
    if (side >= 1e9)
      throw new Error("Invalid widget side");
  }
  eq(other) {
    return this == other || other instanceof WidgetDecoration && other.widget.eq(this.widget) && other.side == this.side && other.trackMode == this.trackMode;
  }
}
function selectorEq(a, b) {
  return a ? !!b && a.eq(b) : !b;
}
class AttributeDecoration extends Decoration.Point {
  attrs;
  selector;
  constructor(attrs, selector) {
    super();
    this.attrs = attrs;
    this.selector = selector;
  }
  eq(other) {
    return this == other || other instanceof AttributeDecoration && Attributes.eq(other.attrs, this.attrs) && selectorEq(other.selector, this.selector);
  }
  get trackMode() {
    return "after";
  }
  get side() {
    return 1e9;
  }
}
class WrapperDecoration extends Decoration.Point {
  elt;
  selector;
  constructor(elt, selector) {
    super();
    this.elt = elt;
    this.selector = selector;
  }
  eq(other) {
    return this == other || other instanceof WrapperDecoration && other.elt.eq(this.elt) && selectorEq(other.selector, this.selector);
  }
  get trackMode() {
    return "after";
  }
  get side() {
    return 1e9;
  }
}
const nodeSelectionDeco = /* @__PURE__ */ Decoration.Point.attributes({ class: "wg-selected-node" });
function nodeSelection(state) {
  if (state.selection instanceof GardSelection.Node)
    return PointSet.create([[nodeSelectionDeco, state.selection.from]]);
  return PointSet.empty;
}
const none = [];
function getDecoSet(state) {
  let set = { points: /* @__PURE__ */ new Map(), ranges: /* @__PURE__ */ new Map() };
  for (let src of state.facet(Decoration.Point.source))
    set.points.set(src, src(state));
  for (let src of state.facet(Decoration.Range.source))
    set.ranges.set(src, src(state));
  return set;
}
function compareDecoSet(setA, setB, cmp) {
  for (let [srcA, valA] of setA)
    cmp(valA, setB.get(srcA) || null);
  for (let [srcB, valB] of setB)
    if (!setA.has(srcB))
      cmp(null, valB);
}
const globalDecoFacets = [tagShape, tagWidget, tagWrapper, tagAttribute, markShape];
function findChangedRanges(prevState, prevDeco, state, deco, sections) {
  let result = [];
  let globalChange = globalDecoFacets.some((facet) => prevState.facet(facet) !== state.facet(facet));
  for (let i = 0, posA = 0, posB = 0; i < sections.length; ) {
    let len = sections[i++], ins = sections[i++];
    if (ins == -1 && globalChange) {
      addSection(result, len, -2);
    } else if (ins == -1) {
      let endB = posB + len;
      let cur = [], curPos = 0, ranges2 = [cur];
      let add = (from, to) => {
        if (from < curPos) {
          ranges2.push(cur = []);
          curPos = 0;
        }
        addRange(cur, from, to);
        curPos = to;
      };
      compareDecoSet(prevDeco.ranges, deco.ranges, (a, b) => {
        (a || RangeSet.empty).compareRange(posA, b || RangeSet.empty, posB, len, add);
      });
      compareDecoSet(prevDeco.points, deco.points, (a, b) => {
        (a || PointSet.empty).compareRange(posA, b || PointSet.empty, posB, len, (pos2, val) => {
          add(pos2, Math.min(pos2 + (val instanceof WidgetDecoration ? 0 : 1), endB));
        });
      });
      let joined = joinRanges(ranges2), pos = posB, end = pos + len, j = 0;
      if (joined.length && joined[0] == pos && joined[1] == pos && result.length && result[result.length - 1] != -1)
        j = 2;
      for (; j < joined.length; ) {
        let from = Math.max(pos, joined[j++]), to = Math.min(end, joined[j++]);
        if (from > pos)
          addSection(result, from - pos, -1);
        if (from <= to)
          addSection(result, to - from, -2);
        pos = to;
      }
      if (pos < end)
        addSection(result, end - pos, -1);
      posA += len;
      posB = endB;
    } else {
      posA += len;
      posB += ins < 0 ? len : ins;
      if (ins >= 0 && result.length && result[result.length - 2] == 0 && result[result.length - 1] == -2) {
        result.pop();
        result.pop();
      }
      addSection(result, len, ins);
    }
  }
  return result;
}
class SpanIterator {
  ranges;
  points;
  end;
  active = [];
  activeEnd = [];
  from;
  to;
  point = null;
  pointSource = null;
  done = false;
  constructor(ranges2, points, start, end, inclusive) {
    this.ranges = ranges2;
    this.points = points;
    this.end = end;
    this.from = this.to = start;
    ranges2.goto(start);
    points.goto(start, inclusive ? -1e9 : 1e9);
  }
  next() {
    if (this.done)
      return this;
    if (this.point)
      this.point = null;
    let { ranges: ranges2, points, active, activeEnd } = this;
    while (true) {
      let [startPos, startSide] = ranges2.value ? [ranges2.from, ranges2.value.inclusiveStart ? -1 : 1] : [1e9, 0];
      let endPos = 1e9, endSide = 0, nextActive = -1;
      for (let i = 0; i < active.length; i++) {
        let pos = activeEnd[i], side = active[i].inclusiveEnd ? 1 : -1;
        if ((pos - endPos || side - endSide) < 0) {
          endPos = pos;
          endSide = side;
          nextActive = i;
        }
      }
      let [pointPos, pointSide] = points.value ? [points.from, points.value.side] : [1e9, 1];
      let nextPos = Math.min(startPos, endPos, pointPos);
      if (this.to == this.end && nextPos > this.to) {
        this.done = true;
        break;
      } else if (nextPos > this.to) {
        this.from = this.to;
        this.to = Math.min(this.end, nextPos);
        break;
      } else if (pointPos == nextPos && (startPos > pointPos || pointSide < 0) && (endPos > pointPos || pointSide < 0)) {
        this.point = this.points.value;
        this.pointSource = this.points.set;
        this.from = this.to = this.points.from;
        this.points.next();
        break;
      } else if ((startPos - endPos || startSide - endSide) < 0) {
        active.push(this.ranges.value);
        activeEnd.push(this.ranges.to);
        this.ranges.next();
      } else {
        active.splice(nextActive, 1);
        activeEnd.splice(nextActive, 1);
      }
    }
    return this;
  }
}
function tagScope(tag, atom) {
  return 4 | (atom ? 1 | (tag.type.isInline ? 2 : 0) : 0);
}
function renderWrapper(src) {
  if (src instanceof WrapperRangeDecoration)
    return src.elt;
  return renderMarkWrapper(src);
}
const renderMarkWrapper = /* @__PURE__ */ memo((mark) => {
  let shape = mark.type.element;
  return Elt.create(shape.name, shape.attrs(mark.value), Elt.hole);
});
class DecoIterator {
  state;
  decoSet;
  tagShapes;
  globalWidgets;
  globalWrappers;
  globalAttrs;
  markShapes;
  schema;
  pos;
  rangeCursor;
  pointSets;
  pointCursor;
  endWidgets;
  constructor(state, decoSet) {
    this.state = state;
    this.decoSet = decoSet;
    this.tagShapes = state.facet(tagShape);
    this.globalWidgets = state.facet(tagWidget);
    this.endWidgets = this.globalWidgets.some((w) => (w.place == 1 || w.place == 3) && typeof w.widget == "function");
    this.globalWrappers = state.facet(tagWrapper);
    this.globalAttrs = state.facet(tagAttribute);
    this.markShapes = state.facet(markShape);
    this.pos = state.doc.resolve(0);
    this.schema = state.schema;
    this.rangeCursor = RangeSet.cursor(state.facet(Decoration.Range.source).map((s) => s(state)));
    this.pointSets = state.facet(Decoration.Point.source).map((s) => s(state));
    this.pointCursor = PointSet.cursor(this.pointSets);
  }
  widgets(tag, place, walker) {
    if (place == 2 && tag.type.isInline)
      walker.widget(Widget.img, -1);
    for (let src of this.globalWidgets) {
      if (src.place == place && tag.type == src.type) {
        let widget = typeof src.widget == "function" ? src.widget(tag) : src.widget;
        if (widget)
          walker.widget(widget, place == 0 || place == 3 ? 1 : -1);
      }
    }
    if (place == 3 && tag.type.isInline)
      walker.widget(Widget.img, 1);
  }
  hasEndWidget(type) {
    return this.globalWidgets.some((tw) => tw.type == type && (tw.place == 3 || tw.place == 1) && typeof tw.widget == "function");
  }
  nodeWrappers(tag, active, atom) {
    let wrappers;
    for (let mark of tag.marks) {
      let shape = this.markShapes.get(mark.type) || mark.type;
      if (shape.element)
        (wrappers || (wrappers = [])).push(shape == mark.type ? mark : shape.of(mark.value));
    }
    if (active.length) {
      for (let val of active) {
        if (val instanceof WrapperRangeDecoration && tagScope(tag, atom) & val.scope && (!val.query || this.schema.matchNode(tag.type, val.query)))
          (wrappers || (wrappers = [])).push(val);
      }
    }
    if (!wrappers)
      return none;
    if (wrappers.length > 1)
      wrappers.sort((a, b) => (a.spanning == b.spanning ? 0 : a.spanning ? -1 : 1) || a.rank - b.rank);
    return wrappers;
  }
  walk(from, inclusiveStart, to, walker) {
    let iter = new SpanIterator(this.rangeCursor, this.pointCursor, from, to, inclusiveStart);
    let pos = this.pos.advance(from - this.pos.pos), started = inclusiveStart;
    let atomParent;
    for (let p = pos.parent; p; p = p.parent)
      if (!p.node.isDoc && (this.state.isAtom(p.type) || this.hasAtomShape(p.before)))
        atomParent = p;
    let pendingDeco = [], pendingPos = -1;
    let pendingShape = null, pendingShapeSet = null;
    let wrap = {
      skip: (node, pos2) => {
        if (started)
          this.widgets(node.tag, 0, walker);
        else
          started = true;
        let hasPending = pendingPos == pos2 && !node.isText;
        let shape = this.tagShape(node.tag, iter.active, hasPending ? pendingShape : null);
        if (hasPending)
          for (let deco of pendingDeco)
            shape = applyDeco(shape, deco, node.tag);
        if (shape.hasContent)
          throw new Error("Leaf nodes shapes shouldn't have a content hole");
        walker.node(node, shape, this.nodeWrappers(node.tag, iter.active, true), void 0);
        this.widgets(node.tag, 1, walker);
      },
      enterPlot: (node, pos2, parent, index) => {
        if (started)
          this.widgets(node.tag, 0, walker);
        else
          started = true;
        let shape = this.tagShape(node.tag, iter.active, pendingShape && pendingPos == pos2 ? pendingShape : null);
        if (pendingPos == pos2)
          for (let deco of pendingDeco)
            shape = applyDeco(shape, deco, node.tag);
        let wrappers = this.nodeWrappers(node.tag, iter.active, !shape.hasContent);
        let atom = !shape.hasContent;
        if (atom) {
          walker.node(node, shape, wrappers, pos2 + node.length > to ? to - pos2 : void 0);
          if (pos2 + node.length > to)
            atomParent = Pos.Plot.create(parent, node, pos2, index);
          return false;
        } else {
          walker.enter(node, shape, wrappers);
          this.widgets(node.tag, 2, walker);
        }
      },
      leavePlot: (tag) => {
        if (started && !atomParent)
          this.widgets(tag, 3, walker);
        else
          started = true;
        walker.leave();
        this.widgets(tag, 1, walker);
      }
    };
    if (inclusiveStart && !atomParent) {
      let before = pos.nodeBefore;
      if (before)
        this.widgets(before.tag, 1, walker);
      else
        this.widgets(pos.parent.tag, 2, walker);
    }
    for (; !iter.next().done; ) {
      if (atomParent) {
        let end = Math.min(to, atomParent.after), done = atomParent.after <= to;
        walker.nodePart(atomParent.node, end - pos.pos, done);
        pos = pos.advance(end - pos.pos);
        if (done) {
          this.widgets(atomParent.tag, 1, walker);
          atomParent = void 0;
        }
        while (iter.point && iter.from < end)
          iter.next();
      } else if (iter.point) {
        let value = iter.point;
        if (value instanceof WidgetDecoration) {
          walker.widget(value.widget, value.side);
        } else {
          if (pendingPos < pos.pos) {
            pendingDeco.length = 0;
            pendingShape = null;
            pendingPos = pos.pos;
          }
          if (value instanceof ShapeDecoration && (!pendingShape || compareSetPrec(pendingShapeSet, iter.pointSource, this.pointSets))) {
            pendingShape = value;
            pendingShapeSet = iter.pointSource;
          } else {
            pendingDeco.push(value);
          }
        }
      } else {
        pos = pos.walk(iter.to - iter.from, wrap);
        if (pos.pos > iter.to) {
          if (pos.pos > to)
            break;
          iter = new SpanIterator(this.rangeCursor, this.pointCursor, pos.pos, to, true);
        }
      }
    }
    if (pos.pos < to)
      pos = pos.walk(to - pos.pos, wrap);
    if (atomParent) {
      walker.nodePart(atomParent.node, 0, atomParent.after == to);
    } else {
      let after = pos.nodeAfter;
      if (after)
        this.widgets(after.tag, 0, walker);
      else
        this.widgets(pos.parent.tag, 3, walker);
    }
    this.pos = pos.pos > to ? this.state.doc.resolve(to) : pos;
  }
  tagShape(tag, active, fromPoint) {
    let shape = fromPoint ? fromPoint.shape : this.tagShapes.get(tag.type)?.(tag) ?? baseTagShape(tag);
    if (tag.marks.length)
      shape = addMarkAttributes(this.markShapes, shape, tag);
    let add;
    for (let src of this.globalAttrs)
      if (tag.type == src.type) {
        if (src.target && shape instanceof Elt)
          shape = shape.addAttrs([src.attr, src.value(tag)], src.target);
        else
          Attributes.push(add || (add = []), src.attr, src.value(tag));
      }
    let scope = tagScope(tag, !shape.hasContent);
    for (let { type, elt, target } of this.globalWrappers)
      if (tag.type == type) {
        shape = target && shape instanceof Elt ? shape.wrap(elt, target) : elt.fill([shape]);
      }
    for (let deco of active) {
      if (deco instanceof AttributeRangeDecoration && scope & deco.scope && (!deco.query || this.schema.matchNode(tag.type, deco.query)))
        Attributes.push(add || (add = []), deco.attribute, deco.value);
    }
    if (add) {
      if (shape instanceof Elt)
        shape = Elt.create(shape.tagName, Attributes.merge(shape.attrs, add), shape.children);
      else
        shape = Elt.create(tag.type.isBlock ? "div" : "span", add, [shape]);
    }
    return shape;
  }
  atomCache = /* @__PURE__ */ new Map();
  hasAtomShape(pos) {
    let has = this.atomCache.get(pos);
    if (has == null) {
      has = this.pointSets.some((s) => s.at(pos, (d) => d instanceof ShapeDecoration && !d.shape.hasContent));
      this.atomCache.set(pos, has);
    }
    return has;
  }
}
function compareSetPrec(setA, setB, array) {
  if (setA != setB)
    for (let set of array) {
      if (set == setA)
        return -1;
      if (set == setB)
        return 1;
    }
  return 0;
}
function eqArray(a, b) {
  if (!a || !b)
    return a == b;
  if (a == b)
    return true;
  if (a.length != b.length)
    return false;
  for (let i = 0; i < a.length; i++)
    if (!a[i].eq(b[i]))
      return false;
  return true;
}
const exceptionSink = /* @__PURE__ */ GardState.Facet.define({ name: "exceptionSink" });
function logException(state, exception, context) {
  let handler = state.facet(exceptionSink);
  if (handler.length)
    handler[0](exception);
  else if (window.onerror)
    window.onerror(String(exception), context, void 0, void 0, exception);
  else if (context)
    console.error(context + ":", exception);
  else
    console.error(exception);
}
function isElt(node) {
  return node.nodeType == 1;
}
function isText(node) {
  return node.nodeType == 3;
}
function getSelection(root) {
  let target;
  if (root.nodeType == 11) {
    target = root.getSelection ? root : root.ownerDocument;
  } else {
    target = root;
  }
  return target.getSelection();
}
function hasSelection(dom, selection) {
  if (!selection.focusNode)
    return false;
  try {
    return dom.contains(selection.focusNode);
  } catch (_) {
    return false;
  }
}
function isEquivalentPosition(node, off, targetNode, targetOff) {
  return targetNode ? scanFor(node, off, targetNode, targetOff, -1) || scanFor(node, off, targetNode, targetOff, 1) : false;
}
function domIndex(node) {
  for (var index = 0; ; index++) {
    node = node.previousSibling;
    if (!node)
      return index;
  }
}
function rmDOM(dom) {
  let next = dom.nextSibling;
  dom.remove();
  return next;
}
function isBlockElement(node) {
  let tile = node.wgTile;
  if (tile?.tag)
    return tile.tag.type.isBlock;
  return isElt(node) && /^(DIV|P|LI|UL|OL|BLOCKQUOTE|DD|DT|H\d|SECTION|PRE)$/.test(node.nodeName);
}
function isBlocking(node) {
  let tile = node.wgTile;
  if (tile)
    return !tile.isText && (tile.isNodeOuter || tile.isPoint && tile.flags & 96);
  return isElt(node) && node.contentEditable == "false";
}
function scanFor(node, off, targetNode, targetOff, dir) {
  for (; ; ) {
    if (node == targetNode && off == targetOff)
      return true;
    if (off == (dir < 0 ? 0 : maxOffset(node))) {
      if (isBlockElement(node))
        return false;
      let parent = node.parentNode;
      if (!parent || !isElt(parent))
        return false;
      off = domIndex(node) + (dir < 0 ? 0 : 1);
      node = parent;
    } else if (isElt(node)) {
      node = node.childNodes[off + (dir < 0 ? -1 : 0)];
      if (isBlocking(node))
        return false;
      off = dir < 0 ? maxOffset(node) : 0;
    } else {
      return false;
    }
  }
}
function maxOffset(node) {
  return isText(node) ? node.nodeValue.length : node.childNodes.length;
}
function windowRect(win) {
  let vp = win.visualViewport;
  return new DOMRect(0, 0, vp ? vp.width : win.innerWidth, vp ? vp.height : win.innerHeight);
}
function getScale(elt, rect) {
  let scaleX = rect.width / elt.offsetWidth;
  let scaleY = rect.height / elt.offsetHeight;
  if (scaleX > 0.995 && scaleX < 1.005 || !isFinite(scaleX) || Math.abs(rect.width - elt.offsetWidth) < 1)
    scaleX = 1;
  if (scaleY > 0.995 && scaleY < 1.005 || !isFinite(scaleY) || Math.abs(rect.height - elt.offsetHeight) < 1)
    scaleY = 1;
  return { scaleX, scaleY };
}
function scrollRectIntoView(dom, rect, side, x, y, xMargin, yMargin, ltr) {
  let doc2 = dom.ownerDocument, win = doc2.defaultView || window;
  for (let cur = dom, stop = false; cur && !stop; ) {
    if (isElt(cur)) {
      let bounding, top2 = cur == doc2.body;
      let scaleX = 1, scaleY = 1;
      if (top2) {
        bounding = windowRect(win);
      } else {
        if (/^(fixed|sticky)$/.test(getComputedStyle(cur).position))
          stop = true;
        if (cur.scrollHeight <= cur.clientHeight && cur.scrollWidth <= cur.clientWidth) {
          cur = cur.assignedSlot || cur.parentNode;
          continue;
        }
        let rect2 = cur.getBoundingClientRect();
        ({ scaleX, scaleY } = getScale(cur, rect2));
        bounding = new DOMRect(rect2.left, rect2.top, cur.clientWidth * scaleX, cur.clientHeight * scaleY);
      }
      let moveX = 0, moveY = 0;
      if (y == "nearest") {
        if (rect.top < bounding.top) {
          moveY = -(bounding.top - rect.top + yMargin);
          if (side > 0 && rect.bottom > bounding.bottom + moveY)
            moveY = rect.bottom - bounding.bottom + moveY + yMargin;
        } else if (rect.bottom > bounding.bottom) {
          moveY = rect.bottom - bounding.bottom + yMargin;
          if (side < 0 && rect.top - moveY < bounding.top)
            moveY = -(bounding.top + moveY - rect.top + yMargin);
        }
      } else {
        let rectHeight = rect.bottom - rect.top, boundingHeight = bounding.bottom - bounding.top;
        let targetTop = y == "center" && rectHeight <= boundingHeight ? rect.top + rectHeight / 2 - boundingHeight / 2 : y == "start" || y == "center" && side < 0 ? rect.top - yMargin : rect.bottom - boundingHeight + yMargin;
        moveY = targetTop - bounding.top;
      }
      if (x == "nearest") {
        if (rect.left < bounding.left) {
          moveX = -(bounding.left - rect.left + xMargin);
          if (side > 0 && rect.right > bounding.right + moveX)
            moveX = rect.right - bounding.right + moveX + xMargin;
        } else if (rect.right > bounding.right) {
          moveX = rect.right - bounding.right + xMargin;
          if (side < 0 && rect.left < bounding.left + moveX)
            moveX = -(bounding.left + moveX - rect.left + xMargin);
        }
      } else {
        let targetLeft = x == "center" ? rect.left + (rect.right - rect.left) / 2 - (bounding.right - bounding.left) / 2 : x == "start" == ltr ? rect.left - xMargin : rect.right - (bounding.right - bounding.left) + xMargin;
        moveX = targetLeft - bounding.left;
      }
      if (moveX || moveY) {
        if (top2) {
          win.scrollBy(moveX, moveY);
        } else {
          let movedX = 0, movedY = 0;
          if (moveY) {
            let start = cur.scrollTop;
            cur.scrollTop += moveY / scaleY;
            movedY = (cur.scrollTop - start) * scaleY;
          }
          if (moveX) {
            let start = cur.scrollLeft;
            cur.scrollLeft += moveX / scaleX;
            movedX = (cur.scrollLeft - start) * scaleX;
          }
          rect = {
            left: rect.left - movedX,
            top: rect.top - movedY,
            right: rect.right - movedX,
            bottom: rect.bottom - movedY
          };
          if (movedX && Math.abs(movedX - moveX) < 1)
            x = "nearest";
          if (movedY && Math.abs(movedY - moveY) < 1)
            y = "nearest";
        }
      }
      if (top2)
        break;
      cur = cur.assignedSlot || cur.parentNode;
    } else if (cur.nodeType == 11) {
      cur = cur.host;
    } else {
      break;
    }
  }
}
function scrollableParents(dom) {
  let doc2 = dom.ownerDocument, x, y;
  for (let cur = dom.parentNode; cur; ) {
    if (cur == doc2.body || x && y) {
      break;
    } else if (isElt(cur)) {
      if (!y && cur.scrollHeight > cur.clientHeight)
        y = cur;
      if (!x && cur.scrollWidth > cur.clientWidth)
        x = cur;
      cur = cur.assignedSlot || cur.parentNode;
    } else if (cur.nodeType == 11) {
      cur = cur.host;
    } else {
      break;
    }
  }
  return { x, y };
}
class DOMSelectionState {
  anchorNode = null;
  anchorOffset = 0;
  focusNode = null;
  focusOffset = 0;
  eq(domSel) {
    return this.anchorNode == domSel.anchorNode && this.anchorOffset == domSel.anchorOffset && this.focusNode == domSel.focusNode && this.focusOffset == domSel.focusOffset;
  }
  get empty() {
    return this.anchorNode == this.focusNode && this.anchorOffset == this.focusOffset;
  }
  setRange(range) {
    let { anchorNode, focusNode } = range;
    this.set(anchorNode, Math.min(range.anchorOffset, anchorNode ? maxOffset(anchorNode) : 0), focusNode, Math.min(range.focusOffset, focusNode ? maxOffset(focusNode) : 0));
  }
  set(anchorNode, anchorOffset, focusNode, focusOffset) {
    this.anchorNode = anchorNode;
    this.anchorOffset = anchorOffset;
    this.focusNode = focusNode;
    this.focusOffset = focusOffset;
  }
}
let scratchRange;
function textRange(node, from, to = from) {
  let range = scratchRange || (scratchRange = document.createRange());
  range.setEnd(node, to);
  range.setStart(node, from);
  return range;
}
function clearScratchRange() {
  if (scratchRange) {
    scratchRange.detach();
    scratchRange = null;
  }
}
function nonZero(rect) {
  return rect.top < rect.bottom || rect.left < rect.right;
}
function singleRect(target, bias, preferWide = false) {
  if ("nodeType" in target && isText(target))
    target = textRange(target, 0, target.nodeValue.length);
  let rects = target.getClientRects();
  for (let i = bias < 0 ? 0 : rects.length - 1; bias < 0 ? i < rects.length : i >= 0; i -= bias) {
    let rect = rects[i];
    if (nonZero(rect) && (!preferWide || rect.width))
      return rect;
  }
  return Array.prototype.find.call(rects, nonZero) || target.getBoundingClientRect();
}
function getRoot(node) {
  while (node) {
    if (node && (node.nodeType == 9 || node.nodeType == 11 && node.host))
      return node;
    node = node.assignedSlot || node.parentNode;
  }
  return null;
}
function textNodeBefore(startNode, startOffset) {
  for (let node = startNode, offset = startOffset; ; ) {
    if (offset > 0 && isText(node)) {
      return node;
    } else if (offset > 0 && isElt(node)) {
      if (node.contentEditable == "false")
        return null;
      node = node.childNodes[offset - 1];
      offset = maxOffset(node);
    } else if (node.parentNode && !isBlockElement(node)) {
      offset = domIndex(node);
      node = node.parentNode;
    } else {
      return null;
    }
  }
}
function textNodeAfter(startNode, startOffset) {
  for (let node = startNode, offset = startOffset; ; ) {
    if (isText(node) && offset < node.nodeValue.length) {
      return node;
    } else if (isElt(node) && offset < node.childNodes.length) {
      if (node.contentEditable == "false")
        return null;
      node = node.childNodes[offset];
      offset = 0;
    } else if (node.parentNode && !isBlockElement(node)) {
      offset = domIndex(node) + 1;
      node = node.parentNode;
    } else {
      return null;
    }
  }
}
function atElementStart(doc2, selection) {
  let node = selection.focusNode, offset = selection.focusOffset;
  if (!node || selection.anchorNode != node || selection.anchorOffset != offset)
    return false;
  for (; ; ) {
    if (offset) {
      if (!isElt(node))
        return false;
      let prev = node.childNodes[offset - 1];
      if (!prev || prev.contentEditable == "false")
        offset--;
      else {
        node = prev;
        offset = maxOffset(node);
      }
    } else if (node == doc2) {
      return true;
    } else {
      offset = domIndex(node);
      node = node.parentNode;
    }
  }
}
class CoordPos {
  pos;
  target;
  side;
  vertOutside;
  constructor(pos, target, side, vertOutside) {
    this.pos = pos;
    this.target = target;
    this.side = side;
    this.vertOutside = vertOutside;
  }
  map(mapping) {
    let target = this.target == null ? null : mapping.mapPos(this.target, 1, "after");
    return new CoordPos(mapping.mapPos(this.pos), target, this.side, this.vertOutside);
  }
  static create(pos, side, target = null, vertOutside = false) {
    return new CoordPos(pos, target, side, vertOutside);
  }
}
class TilePos {
  tile;
  offset;
  pos;
  constructor(tile, offset, pos) {
    this.tile = tile;
    this.offset = offset;
    this.pos = pos;
  }
  get dom() {
    return this.tile.dom;
  }
}
class Tile {
  dom;
  parent = null;
  length = 0;
  flags;
  constructor(dom, flags) {
    this.dom = dom;
    this.flags = flags & -257;
    dom.wgTile = this;
  }
  get isAtom() {
    return false;
  }
  get isNodeOuter() {
    return false;
  }
  get isNodeInner() {
    return (this.flags & 1) > 0;
  }
  get isNode() {
    return this.isNodeOuter || (this.flags & 1) > 0;
  }
  get isPlotContent() {
    return (this.flags & 2) > 0;
  }
  get isText() {
    return false;
  }
  get isDoc() {
    return false;
  }
  get isWrapper() {
    return (this.flags & 8) > 0;
  }
  get isSpanning() {
    return false;
  }
  get isComposition() {
    return (this.flags & 128) > 0;
  }
  get isPoint() {
    return (this.flags & 16) > 0;
  }
  get tag() {
    return null;
  }
  posBeforeChild(child, ownStart = this.posAtStart) {
    for (let i = 0, pos = ownStart; ; i++) {
      let cur = this.children[i];
      if (cur == child)
        return pos;
      pos += cur.length;
    }
  }
  get posBefore() {
    return this.parent.posBeforeChild(this);
  }
  get posAtStart() {
    return this.parent ? this.parent.posBeforeChild(this) + this.boundary : 0;
  }
  get posAfter() {
    return this.posBefore + this.length;
  }
  get posAtEnd() {
    return this.posAtStart + this.length - 2 * this.boundary;
  }
  get boundary() {
    return 0;
  }
  get firstChild() {
    return this.children.length ? this.children[0] : null;
  }
  get lastChild() {
    let last = this.children.length - 1;
    return last < 0 ? null : this.children[last];
  }
  ignoreEvent(event) {
    return false;
  }
  get ignoreMutations() {
    return false;
  }
  toString() {
    return this.dom.nodeName + (this.children.length ? `(${this.children})` : "");
  }
  connect() {
    for (let ch of this.children)
      ch.connect();
  }
  disconnect(reused) {
    if (!reused || reused.get(this) != 1)
      for (let ch of this.children)
        ch.disconnect(reused);
  }
  nearestNode() {
    let tile = this;
    while (!tile.tag)
      tile = tile.parent;
    return tile;
  }
  markDirty() {
    if (!(this.flags & 16384)) {
      this.flags |= 16384;
      this.parent?.markDirty();
    }
  }
  posAtCoords(state, x, y) {
    let nodeTile = this.nearestNode();
    return nodeTile.posAtCoordsInner(nodeTile.posAtStart, state, x, y, null, 1);
  }
  static get(node) {
    return node.wgTile;
  }
}
function checkSync(tile) {
  if (tile.flags & 256 && !(tile.flags & 16384))
    return false;
  tile.flags |= 256;
  tile.flags &= -16385;
  return true;
}
class CompositeTile extends Tile {
  children = [];
  addChild(child) {
    if (this.flags & 256)
      throw new Error("Cannot add to a synced tile");
    if (this.flags & 8192 && !(child.flags & 4096)) {
      let i = this.children.length;
      while (i > 0 && this.children[i - 1].flags & 4096)
        i--;
      this.children.splice(i, 0, child);
    } else {
      this.children.push(child);
    }
    child.parent = this;
  }
  putChild(child, index) {
    this.children.splice(index, 0, child);
    child.parent = this;
  }
  sync() {
    if (!checkSync(this))
      return;
    let len = this.boundary * 2;
    for (let ch of this.children) {
      ch.sync();
      len += ch.length;
    }
    if (!(this.flags & 512))
      this.length = len;
    this.syncChildren();
  }
  syncChildren() {
    let prev = null, next = this.dom.firstChild;
    for (let child of this.children) {
      if (child.dom.parentNode == this.dom) {
        while (next && next != child.dom)
          next = rmDOM(next);
      } else {
        this.dom.insertBefore(child.dom, next);
      }
      prev = child.dom;
      next = prev.nextSibling;
    }
    while (next)
      next = rmDOM(next);
  }
  posAtCoordsInner(start, state, x, y, textblock, orientation) {
    let { tag } = this, outerOrientation = orientation;
    if (tag && tag.isPlot) {
      orientation = tag.type.orientation == "row" ? 0 : 1;
      if (tag.isTextblock)
        textblock = TextblockMap.get(state, start, start ? state.doc.plotAt(start - 1) : state.doc);
      else if (tag.type.isBlock)
        textblock = null;
    } else if (tag && tag.isText) {
      orientation = 0;
    }
    let result = this.isAtom || !this.children.length ? null : orientation == 1 ? this.posAtCoordsCol(start, state, x, y, textblock) : this.posAtCoordsRow(start, state, x, y, textblock);
    if (result)
      return result;
    let rect = this.dom.getBoundingClientRect();
    let after = outerOrientation == 0 ? x > (rect.left + rect.right) / 2 : y > (rect.top + rect.bottom) / 2;
    let target = this.tag && this.tag.type.isSelectable && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom ? start : null;
    return CoordPos.create(start + (after ? this.length - 2 * this.boundary : 0), after ? -1 : 1, target);
  }
  posAtCoordsRow(start, state, x, y, textblock) {
    let result = rowScan(x, y, (add) => {
      for (let child of this.children) {
        if (child instanceof WidgetTile && !child.widget.type.inFlow)
          continue;
        let rects, { dom } = child;
        if (isElt(dom))
          rects = dom.getClientRects();
        else if (isText(dom))
          rects = textRange(dom, 0, dom.nodeValue.length).getClientRects();
        else
          continue;
        for (let i = 0; i < rects.length; i++)
          if (add(rects[i], child))
            return;
      }
    });
    if (!result)
      return null;
    let { closest, rect } = result;
    let pos = this.posBeforeChild(closest, start);
    if (textblock && textblock.start == start && (x < rect.left || x > rect.right)) {
      let start2 = x < rect.left == textblock.ltr;
      let span = start2 ? textblock.order[0] : textblock.order[textblock.order.length - 1];
      if (span.ltr != textblock.ltr && pos >= span.from + textblock.start && pos <= span.to + textblock.start)
        return start2 ? CoordPos.create(textblock.start, -1) : CoordPos.create(textblock.start + textblock.node.contentLength, 1);
    }
    if (closest.dom.nodeName == "BR")
      return CoordPos.create(pos, 1);
    if (closest.tag && closest.tag.isPlot && closest.tag.type.isInline) {
      if (x > rect.right)
        return CoordPos.create(pos + closest.length, -1);
      if (x < rect.left)
        return CoordPos.create(pos, 1);
    }
    return closest.posAtCoordsInner(pos + closest.boundary, state, x, Math.max(rect.top, Math.min(rect.bottom, y)), textblock, 0);
  }
  posAtCoordsCol(start, state, x, y, textblock) {
    let lastBot = -1;
    for (let child of this.children) {
      if (child.isPoint || !isElt(child.dom))
        continue;
      let rect = child.dom.getBoundingClientRect();
      if (rect.top > y)
        return CoordPos.create(this.posBeforeChild(child, start), y > (lastBot + rect.top) / 2 ? 1 : -1);
      if (rect.bottom >= y)
        return child.posAtCoordsInner(this.posBeforeChild(child, start) + child.boundary, state, x, y, textblock, 1);
      lastBot = rect.bottom;
    }
    return CoordPos.create(start + this.length - 2 * this.boundary, -1);
  }
}
function rowScan(x, y, scan, depth2 = 0) {
  if (depth2 > 1)
    return null;
  let closest = null, closestDx = 1e8, closestRect = null;
  let above = null, below = null;
  scan((rect, value) => {
    if (rect.bottom < y) {
      if (!above || above.bottom < rect.bottom)
        above = rect;
    } else if (rect.top > y) {
      if (!below || below.top > rect.top)
        below = rect;
    } else {
      let dx = rect.left > x ? rect.left - x : rect.right < x ? x - rect.right : 0;
      if (dx < closestDx) {
        closest = value;
        closestDx = dx;
        closestRect = rect;
        return !dx;
      }
    }
    return false;
  });
  if (closestRect) {
    if (closestDx) {
      if (above && above.bottom > closestRect.top)
        return rowScan(x, above.bottom - 1, scan, depth2 + 1);
      if (below && below.top < closestRect.bottom)
        return rowScan(x, below.top + 1, scan, depth2 + 1);
    }
    return { closest, rect: closestRect };
  }
  let side = above && (!below || y - above.bottom < below.top - y) ? above : below;
  if (!side)
    return null;
  return rowScan(x, (side.top + side.bottom) / 2, scan, depth2 + 1);
}
function ltrAt(state, pos, assoc, textblock) {
  if (textblock === void 0) {
    let { textblockParent: block } = state.doc.resolve(pos);
    textblock = block ? TextblockMap.get(state, block.start, block.node) : null;
  }
  if (!textblock)
    return state.textLTR;
  let found = BidiSpan.find(textblock.order, textblock.toIndex(pos), assoc);
  return textblock.order[found].ltr;
}
class DocTile extends CompositeTile {
  state;
  cursorWrapper;
  decoSet;
  constructor(state, dom, cursorWrapper, decoSet) {
    super(dom, 2);
    this.state = state;
    this.cursorWrapper = cursorWrapper;
    this.decoSet = decoSet;
  }
  static create(state, dom, wg2) {
    return new DocTile(state, dom, null, { points: /* @__PURE__ */ new Map(), ranges: /* @__PURE__ */ new Map() }).updateRanges(state, getDecoSet(state), [0, state.doc.length], wg2);
  }
  get isDoc() {
    return true;
  }
  get tag() {
    return this.state.doc.tag;
  }
  update(state, changes, wg2, composition) {
    let decoSet = getDecoSet(state);
    let changed = findChangedRanges(this.state, this.decoSet, state, decoSet, changes);
    return this.updateRanges(state, decoSet, changed, wg2, composition);
  }
  updateRanges(state, decoSet, changes, wg2, composition) {
    let wrapper = composition?.wrapCursor || null;
    if (isEmpty(changes) && eqArray(wrapper, this.cursorWrapper))
      return this;
    if (composition) {
      let separated = separateChange(changes, composition.fromB, composition.toB);
      if (!separated)
        composition = null;
      else
        changes = separated;
    }
    let builder = new ContentUpdate(state, this, wg2, new DecoIterator(state, decoSet), wrapper);
    if (composition?.target && Tile.get(composition.target))
      builder.reused.set(Tile.get(composition.target), 2);
    for (let i = 0, posB = 0, startCovered = false; i < changes.length; ) {
      let len = changes[i++], ins = changes[i++];
      if (composition && posB == composition.fromB && ins >= 0) {
        if (!startCovered)
          builder.update(0, true);
        builder.composition(composition, len);
        if (ins && (startCovered = i == changes.length || changes[i + 1] == -1))
          builder.update(0, true);
      } else if (ins == -1) {
        startCovered = builder.keep(len, !startCovered, i == changes.length);
      } else if (ins == -2) {
        builder.update(len, !startCovered);
        startCovered = true;
      } else {
        builder.replace(len, ins, !startCovered);
        startCovered = true;
      }
      posB += ins >= 0 ? ins : len;
    }
    let result = builder.finish();
    result.sync();
    if (wg2.connected) {
      for (let ch of this.children)
        ch.disconnect(builder.reused);
      for (let tile of builder.toConnect)
        tile.widget.type.connect(tile.widget.value, tile.dom);
    }
    return result;
  }
  nearest(dom, requireNode = false) {
    for (let cur = dom; cur; cur = cur.parentNode) {
      let elt = cur.wgTile;
      if (elt && (!requireNode || elt.tag) && this.owns(elt))
        return elt;
    }
    return null;
  }
  owns(elt) {
    for (; ; ) {
      if (elt == this)
        return true;
      let { parent } = elt;
      if (!parent)
        return false;
      elt = parent;
    }
  }
  nodeTile(pos) {
    let off = 0, parent = this;
    search: for (; ; ) {
      for (let ch of parent.children) {
        let end = off + ch.length;
        if (pos < end) {
          if (off == pos && ch.tag || ch instanceof TextTile)
            return ch;
          parent = ch;
          off += ch.boundary;
          continue search;
        }
        off = end;
      }
      return null;
    }
  }
  resolve(pos, side = -1) {
    let parent = this, i = 0;
    search: for (let scan = this, off = 0; ; ) {
      for (let j = 0; j < scan.children.length && off <= pos; j++) {
        let ch = scan.children[j], end = off + ch.length;
        if (scan == parent) {
          if (off == pos)
            i = j;
          else if (pos == end)
            i = j + 1;
        }
        if (!ch.isPoint && ((ch.isPlotContent || ch.isNodeInner) && !ch.boundary ? pos >= off && pos <= end : pos > off && pos < end)) {
          if (ch instanceof TextTile)
            return new TilePos(ch, pos - off, pos);
          else if (ch.isAtom) {
            i = j;
            break search;
          }
          scan = ch;
          off += ch.boundary;
          if (ch.isPlotContent || ch.isWrapper)
            parent = ch;
          continue search;
        }
        off = end;
      }
      break;
    }
    adjust: for (; ; ) {
      if (i) {
        let before = parent.children[i - 1], parentBefore = parent, beforeI = i - 1;
        while (before.isWrapper) {
          parentBefore = before;
          before = before.children[beforeI = before.children.length - 1];
        }
        if (before.isNodeInner && before.flags & 4096 || before.flags & 64) {
          parent = parentBefore;
          i = beforeI;
          continue adjust;
        }
      }
      if (i < parent.children.length) {
        let after = parent.children[i], parentAfter = parent, afterI = i;
        while (after.isWrapper) {
          parentAfter = after;
          after = after.children[afterI = 0];
        }
        if (after.isNodeInner && !(after.flags & 4096) || after.flags & 32) {
          parent = parentAfter;
          i = afterI + 1;
          continue adjust;
        }
      }
      break;
    }
    if (side < 0) {
      while (!i && parent.isWrapper) {
        i = parent.parent.children.indexOf(parent);
        parent = parent.parent;
      }
      while (i) {
        let before = parent.children[i - 1];
        if (before.isPoint && !(before.flags & 96) && !before.isNodeInner) {
          i--;
        } else if (before.isWrapper) {
          parent = before;
          i = parent.children.length;
        } else {
          if (before instanceof TextTile) {
            parent = before;
            i = parent.length;
          }
          break;
        }
      }
    } else {
      while (parent.isWrapper && i == parent.children.length) {
        i = parent.parent.children.indexOf(parent) + 1;
        parent = parent.parent;
      }
      while (i < parent.children.length) {
        let after = parent.children[i];
        if (after.isPoint && !(after.flags & 96) && !after.isNodeInner) {
          i++;
        } else if (after.isWrapper) {
          parent = after;
          i = 0;
        } else {
          if (after instanceof TextTile) {
            parent = after;
            i = 0;
          }
          break;
        }
      }
    }
    return new TilePos(parent, i, pos);
  }
  posFromDOM(dom, offset, bias = -1) {
    let elt = this.nearest(dom);
    if (!elt)
      return this.dom.compareDocumentPosition(dom) & 4 ? this.length : 0;
    if (elt.isText)
      return elt.posAtStart + Math.min(offset, elt.length);
    if (elt.isAtom)
      return elt.posAtStart + (bias > 0 ? elt.length : 0);
    let domBefore, eltBefore;
    if (dom == elt.dom) {
      domBefore = dom.childNodes[offset - 1];
    } else {
      while (dom.parentNode != elt.dom)
        dom = dom.parentNode;
      domBefore = dom.previousSibling;
    }
    if (elt.tag && elt.tag.type.isInline && elt.tag.isPlot && (!domBefore || !domBefore.nextSibling))
      return domBefore ? elt.posAfter : elt.posBefore;
    while (domBefore && !((eltBefore = domBefore.wgTile) && eltBefore.parent == elt))
      domBefore = domBefore.previousSibling;
    return domBefore ? elt.posBeforeChild(eltBefore) + eltBefore.length : elt.posAtStart;
  }
  posBeforeDOM(dom) {
    let tile = this.nearest(dom);
    if (!tile)
      return null;
    let pos = tile.posAtStart;
    if (tile.dom != dom)
      for (let ch of tile.children) {
        if (ch.dom.compareDocumentPosition(dom) & 2)
          break;
        pos += ch.length;
      }
    return pos;
  }
  coordsForElement(pos) {
    let tile = this.nodeTile(pos);
    if (!tile)
      return null;
    if (tile instanceof TextTile)
      return textTileRect(tile, pos - tile.posBefore);
    return tile.dom.getBoundingClientRect();
  }
}
function textTileRect(tile, offset) {
  return textRange(tile.dom, offset, findClusterBreak(tile.text, offset)).getBoundingClientRect();
}
class EltTile extends CompositeTile {
  elt;
  _tag;
  constructor(elt, _tag, flags, length, dom) {
    super(dom, flags);
    this.elt = elt;
    this._tag = _tag;
    this.length = length;
  }
  get isSpanning() {
    return (this.flags & 4) > 0;
  }
  get isNodeOuter() {
    return !!this.tag;
  }
  get isAtom() {
    return !!this._tag && (this.flags & 512) > 0;
  }
  get boundary() {
    return this._tag && !(this.flags & 512) ? 1 : 0;
  }
  get tag() {
    return this._tag;
  }
  get contentTile() {
    if (!(this.flags & 2048))
      return null;
    for (let ch of this.children)
      if (ch.isNodeInner && ch.flags & 2048)
        return ch.contentTile;
    return this;
  }
  static of(elt, tag, flags, length, dom) {
    if (elt.hasContent) {
      flags |= 2048;
      if (elt.children.length > 1) {
        let zero = elt.children.indexOf(0);
        if (zero > -1 && zero < elt.children.length - 1)
          flags |= 8192;
      }
    }
    return new EltTile(elt, tag, flags, length, dom || elt.outerDOM());
  }
}
function setUneditable(dom) {
  if (!isElt(dom)) {
    let span = document.createElement("span");
    span.appendChild(dom);
    dom = span;
  }
  let cur = dom.contentEditable;
  if (cur == "false")
    return true;
  if (cur != "inherit" || /^(br|hr|img|input|wbr)$/i.test(dom.nodeName))
    return false;
  dom.contentEditable = "false";
  return true;
}
class WidgetTile extends Tile {
  widget;
  _tag;
  constructor(widget, _tag, flags, dom, length = 0) {
    super(dom, flags);
    this.widget = widget;
    this._tag = _tag;
    this.length = length;
  }
  get isNodeOuter() {
    return !!this._tag;
  }
  get isAtom() {
    return true;
  }
  get tag() {
    return this._tag;
  }
  get children() {
    return noChildren;
  }
  ignoreEvent(event) {
    return !this.widget.type.propagateEvent(event);
  }
  get ignoreMutations() {
    return !this.widget.type.editable;
  }
  sync() {
    checkSync(this);
  }
  connect() {
    this.widget.type.connect?.(this.widget.value, this.dom);
  }
  disconnect(reused) {
    if (!reused || reused.get(this) != 1)
      this.widget.type.disconnect?.(this.widget.value, this.dom);
  }
  toString() {
    return this.widget.type == Widget.editableText || this.widget.type == Widget.text ? JSON.stringify(this.widget.value) : super.toString();
  }
  posAtCoordsInner(start, state, x, y, textblock, orientation) {
    if (!this.tag)
      return CoordPos.create(start, 1);
    let rect = isElt(this.dom) ? this.dom.getBoundingClientRect() : textRange(this.dom, 0, this.length).getBoundingClientRect();
    let after = orientation == 1 ? y > (rect.top + rect.bottom) / 2 : x < (rect.left + rect.right) / 2 == ltrAt(state, start, 1, textblock);
    return after ? CoordPos.create(start + this.length - 2 * this.boundary, -1, start) : CoordPos.create(start, 1, start);
  }
}
class TextTile extends Tile {
  text;
  constructor(text, dom, flags = 0) {
    super(dom, flags);
    this.text = text;
    this.length = text.length;
  }
  get children() {
    return noChildren;
  }
  get isText() {
    return true;
  }
  get isNodeOuter() {
    return true;
  }
  get isAtom() {
    return true;
  }
  sync() {
    if (!checkSync(this))
      return;
    if (this.dom.nodeValue != this.text)
      this.dom.nodeValue = this.text;
  }
  toString() {
    return JSON.stringify(this.text);
  }
  posAtCoordsInner(start, state, x, y, textblock, orientation) {
    let { closest, rect } = rowScan(x, y, (add) => {
      for (let i = 0; i < this.length; ) {
        let end = findClusterBreak(this.text, i);
        let rect2 = singleRect(textRange(this.dom, i, end), 1, true);
        if (rect2.top != rect2.bottom && add(rect2, i))
          break;
        i = end;
      }
    });
    let pos = start + closest;
    let after = x > (rect.left + rect.right) / 2 == ltrAt(state, pos, 1, textblock);
    if (after)
      return CoordPos.create(start + findClusterBreak(this.text, closest), -1);
    else
      return CoordPos.create(pos, 1);
  }
  static of(text) {
    return new TextTile(text, document.createTextNode(text));
  }
}
const noChildren = [];
class TilePointer {
  tile;
  index;
  parent;
  constructor(tile, index, parent) {
    this.tile = tile;
    this.index = index;
    this.parent = parent;
  }
  walk(dist2, side, walker) {
    let { tile, index, parent } = this, nodeBoundary = 0;
    for (; ; ) {
      if (!dist2 && side < 0 && !nodeBoundary)
        break;
      if (tile.isAtom) {
        if (!dist2)
          break;
        nodeBoundary = 0;
        let left = tile.length - index;
        if (dist2 >= left) {
          dist2 -= left;
          if (left && walker)
            walker.skip(tile, index, tile.length);
          ({ tile, index, parent } = parent);
          index++;
        } else {
          if (walker)
            walker.skip(tile, index, index + dist2);
          index += dist2;
          dist2 = 0;
        }
      } else if (index == tile.children.length) {
        if (!dist2 && (tile.isDoc || nodeBoundary != 2 && tile.isNode))
          break;
        if (walker)
          walker.leave(tile);
        nodeBoundary = tile.isNodeInner ? 2 : 0;
        dist2 -= tile.boundary;
        ({ tile, index, parent } = parent);
        index++;
      } else {
        let next = tile.children[index];
        if (nodeBoundary == 1 && !next.isNodeInner) {
          nodeBoundary = 0;
          if (side < 0 && !dist2)
            break;
        }
        if (!dist2 && next.isNodeInner && !nodeBoundary)
          break;
        if (next.length < dist2 || next.length == dist2 && (next.isPoint || next.boundary)) {
          if (walker)
            walker.skip(next, 0, next.length);
          dist2 -= next.length;
          index++;
          if (!next.isNodeInner)
            nodeBoundary = 0;
        } else {
          if (next.isNodeOuter && !dist2)
            break;
          if (walker && !next.isAtom)
            walker.enter(next);
          dist2 -= next.boundary;
          parent = tile == this.tile && index == this.index ? this : new TilePointer(tile, index, parent);
          tile = next;
          index = 0;
          nodeBoundary = next.isNode ? 1 : 0;
        }
      }
    }
    return tile == this.tile && index == this.index ? this : new TilePointer(tile, index, parent);
  }
  tileAfter() {
    let { tile, index } = this;
    if (tile.isAtom)
      return tile;
    for (; index < tile.children.length; index++) {
      let next = tile.children[index];
      if (!(next instanceof WidgetTile && (next.widget == Widget.blockImg || next.widget == Widget.br)))
        return next;
    }
    return null;
  }
  matchingWrapper(elt, spanning, reused) {
    let best, bestScore = 0;
    let start = this.tile.isText ? this.parent : this;
    for (let { tile, parent } = start; !(tile.isNode || tile.isDoc); { tile, parent } = parent) {
      let wrap = tile;
      if (reused.has(wrap) || wrap.elt.tagName != elt.tagName || wrap.isSpanning != spanning)
        continue;
      let score = Attributes.compare(wrap.elt.attrs, elt.attrs);
      if (!best || bestScore < score) {
        best = wrap;
        bestScore = score;
      }
    }
    if (!best)
      return null;
    if (bestScore < 0)
      updateAttributes(best.dom, best.elt.attrs, elt.attrs);
    reused.set(best, 2);
    return best.dom;
  }
  matchingWidget(widget, sideFlag, reused) {
    let { index, tile, parent } = this;
    if (!tile.isAtom)
      for (; ; ) {
        if (!index) {
          if (!parent || (tile instanceof EltTile ? tile.tag : !(tile instanceof TextTile)))
            break;
          ({ index, tile, parent } = parent);
        } else {
          if (tile instanceof TextTile)
            break;
          let before = tile.children[--index];
          if (!before.isPoint)
            break;
          if (!reused.has(before) && before instanceof WidgetTile && before.widget.eq(widget) && (before.flags & 96) == sideFlag && !(before.flags & 16384)) {
            reused.set(before, 1);
            return before;
          }
        }
      }
    return null;
  }
}
class ContentUpdate {
  state;
  wg;
  deco;
  old;
  new;
  posB = 0;
  reused = /* @__PURE__ */ new Map();
  keepWalker;
  toConnect = [];
  partialNode = null;
  constructor(state, old, wg2, deco, cursorWrapper) {
    this.state = state;
    this.wg = wg2;
    this.deco = deco;
    this.old = new TilePointer(old, 0, null);
    this.new = new DocTile(state, old.dom, cursorWrapper, deco.decoSet);
    this.keepWalker = {
      enter: (tile) => {
        let span = tile.isSpanning && this.enterSpanning(tile.elt);
        if (span) {
          this.new = span;
        } else if (!tile.isNodeInner) {
          let copy2 = this.copyEltStructure(tile);
          this.new.addChild(copy2);
          this.new = copy2.contentTile;
        }
      },
      leave: (tile) => {
        if (tile.isWrapper) {
          for (let scan = this.new, i = 0; ; ) {
            if (!scan.isWrapper)
              break;
            if (scan.elt.eq(tile.elt) && scan.isSpanning == tile.isSpanning) {
              for (let j = 0; j <= i; j++)
                this.up();
              break;
            }
            if (!scan.parent)
              break;
            scan = scan.parent;
          }
        } else if (tile.isNodeOuter) {
          this.leaveNode();
          this.leaveWrappers();
        }
      },
      skip: (tile, from, to) => {
        if (tile.isNodeInner) ;
        else if (!(tile instanceof TextTile)) {
          if (!from && to == tile.length) {
            this.reused.set(tile, 1);
            this.new.addChild(tile);
          } else if (from == 0) {
            let wrappers = 0;
            for (let w = this.new; w && w.isWrapper; w = w.parent)
              wrappers++;
            let shape = tile instanceof EltTile ? tile.elt : tile instanceof WidgetTile ? tile.widget : null;
            if (!shape || !tile.tag)
              throw new Error("Unexpected atom tile");
            this.partialNode = { tag: tile.tag, length: to - from, reuse: tile, shape, wrappers };
          } else {
            if (!this.partialNode)
              throw new Error("Missing partial node");
            if (to == tile.length) {
              let { tag, length, shape, reuse } = this.partialNode;
              this.partialNode = null;
              this.new.addChild(this.buildNodeShape(tag, length + (to - from), shape, reuse));
            } else {
              this.partialNode.length += to - from;
            }
          }
        } else if (this.new.lastChild instanceof TextTile && !this.new.lastChild.isComposition) {
          this.addText(tile.text.slice(from, to));
        } else if (!from && to == tile.text.length && !(tile.flags & 16384) && !this.reused.has(tile)) {
          this.reused.set(tile, 1);
          this.new.addChild(tile);
        } else if (!this.reused.has(tile)) {
          this.reused.set(tile, 2);
          this.new.addChild(new TextTile(tile.text.slice(from, to), tile.dom));
        } else {
          this.new.addChild(TextTile.of(tile.text.slice(from, to)));
        }
      }
    };
  }
  keep(len, includeStart, includeEnd) {
    if (!!this.partialNode != (this.old.tile.isAtom && !this.old.tile.isText)) {
      let dist2 = Math.min(len, this.partialNode ? this.state.doc.nodeAt(this.posB - this.partialNode.length).length - this.partialNode.length : this.old.tile.length - this.old.index);
      this.replace(dist2, dist2, includeStart);
      if (dist2 == len)
        return true;
      includeStart = false;
      len -= dist2;
    }
    this.keepCheckEnd(len, includeStart, includeEnd);
    return includeEnd;
  }
  keepCheckEnd(len, includeStart, includeEnd) {
    let cut = [], end = this.posB + len;
    if (this.deco.endWidgets)
      for (let nw = this.new, { tile, index, parent } = this.old, pos = this.posB; pos < end; ) {
        if (tile.isAtom) {
          pos += tile.length - index;
          ({ tile, index, parent } = parent);
          index++;
        } else if (index < tile.children.length) {
          pos += tile.children[index].length;
          index++;
        } else {
          if (tile.tag) {
            while (!nw.tag && nw.parent)
              nw = nw.parent;
            if (!nw.parent)
              break;
            if (!nw.tag.eq(tile.tag) && (this.deco.hasEndWidget(tile.tag.type) || this.deco.hasEndWidget(nw.tag.type)))
              cut.push(pos);
            nw = nw.parent;
            if (!nw)
              break;
            pos++;
          }
          if (!parent)
            break;
          ({ tile, index, parent } = parent);
          index++;
        }
      }
    for (let i = cut.length; i; ) {
      let from = cut[--i], to = Math.min(from + 1, includeEnd ? end : end - 1);
      while (i && cut[i - 1] == from - 1) {
        from--;
        i--;
      }
      if (from > this.posB)
        this.keepInner(from - this.posB, includeStart, false);
      this.update(to - from, true);
      includeStart = false;
      len = end - to;
    }
    if (len)
      this.keepInner(len, includeStart, includeEnd);
  }
  keepInner(len, includeStart, includeEnd) {
    if (!includeStart) {
      this.old = this.old.walk(0, 1);
      this.openOldWrappers();
    }
    this.old = this.old.walk(len, includeEnd ? 1 : -1, this.keepWalker);
    this.posB += len;
  }
  replace(len, ins, includeStart) {
    let start = this.old.walk(0, 1), end = this.old = start.walk(len, 1);
    this.build(ins, false, includeStart, start, end);
  }
  update(len, includeStart) {
    this.old = this.old.walk(0, 1);
    this.build(len, true, includeStart);
  }
  composition(composition, lenA) {
    this.leaveWrappers();
    if (!composition.target) {
      for (let mark of composition.wrapCursor)
        if (mark.type.element) {
          this.openWrapper(renderMarkWrapper(mark), mark.spanning, false);
        }
      this.new.addChild(new WidgetTile(Widget.img, null, 16 | 32, Widget.img.render(this.wg)));
      return;
    }
    let found = [];
    for (let parent = composition.target.parentNode; parent; parent = parent.parentNode) {
      let tile = parent.wgTile;
      if (!tile) {
        let elt = Elt.create(parent.nodeName.toLowerCase(), takeAttributes(parent), Elt.hole);
        tile = new EltTile(elt, null, 0, 0, parent);
      } else if (tile.isNode || tile.isDoc) {
        break;
      }
      found.push(tile);
    }
    for (let i = found.length - 1; i >= 0; i--) {
      let tile = found[i];
      if (tile.isSpanning && this.enterSpanning(tile.elt)) ;
      else {
        if (tile.isSpanning && this.reused.has(tile)) {
          let owner = tile.dom.wgTile;
          if (owner && owner != tile)
            owner.dom = owner.elt.outerDOM();
        } else {
          this.reused.set(tile, 2);
        }
        tile = EltTile.of(tile.elt, null, tile.flags, 0, tile.dom);
        this.new.addChild(tile);
        this.new = tile;
      }
    }
    this.new.addChild(new TextTile(composition.text, composition.target, 128));
    this.old = this.old.walk(lenA, 1);
    this.posB += composition.text.length;
  }
  build(len, reuse, includeStart, startOld, endOld) {
    this.leaveWrappers();
    let start = this.posB, end = this.posB + len;
    this.deco.walk(start, includeStart, end, {
      enter: (node, elt, wrappers) => {
        this.openWrappers(wrappers, reuse);
        let tile = this.buildNodeShape(node.tag, node.length, elt, reuse ? this.old.tileAfter() : null);
        this.new.addChild(tile);
        this.new = tile.contentTile;
        if (!this.new)
          throw new Error("Non-atom node rendered without hole");
        if (reuse)
          this.old = this.old.walk(1, 1);
        this.posB++;
      },
      leave: () => {
        this.leaveNode();
        if (reuse)
          this.old = this.old.walk(1, 1);
        this.posB++;
      },
      node: (node, shape, wrappers, partial) => {
        this.openWrappers(wrappers, reuse);
        let wrapCount = wrappers.length;
        if (node.is(Leaf.Text)) {
          while (shape instanceof Elt) {
            this.openWrapper(Elt.create(shape.tagName, shape.attrs, Elt.hole), true, reuse);
            wrapCount++;
            shape = shape.children[0];
          }
          let next = (reuse || this.posB == start) && !(this.new.lastChild instanceof TextTile) && this.old.tileAfter();
          if (!(next instanceof TextTile) || this.reused.has(next)) {
            this.addText(node.param);
          } else if (next.text == node.param && !(next.flags & 16384)) {
            this.reused.set(next, 1);
            this.new.addChild(next);
          } else {
            this.reused.set(next, 2);
            this.new.addChild(new TextTile(node.param, next.dom));
          }
        } else if (partial != null) {
          this.partialNode = { tag: node.tag, length: partial, shape, wrappers: wrapCount, reuse: reuse ? this.old.tileAfter() : null };
          if (reuse)
            this.old = this.old.walk(partial, 1);
          this.posB += partial;
          return;
        } else {
          this.new.addChild(this.buildNodeShape(node.tag, node.length, shape, reuse ? this.old.tileAfter() : null));
        }
        for (let i = 0; i < wrapCount; i++)
          this.up();
        if (reuse)
          this.old = this.old.walk(node.length, 1);
        this.posB += node.length;
      },
      nodePart: (node, length, done) => {
        if (!this.partialNode)
          throw new Error("Continuing unknown partial node");
        this.posB += length;
        this.partialNode.tag = node.tag;
        if (reuse)
          this.old = this.old.walk(length, 1);
        if (done) {
          let { tag, shape, wrappers, reuse: reuse2 } = this.partialNode;
          this.partialNode = null;
          this.new.addChild(this.buildNodeShape(tag, node.length, shape, reuse2));
          for (let i = 0; i < wrappers; i++)
            this.up();
        } else {
          this.partialNode.length += length;
        }
      },
      widget: (widget, side) => {
        let sideFlag = side < 0 ? 32 : side > 0 ? 64 : 0;
        let tile = reuse ? this.old.matchingWidget(widget, sideFlag, this.reused) : startOld && this.posB == start ? startOld.matchingWidget(widget, sideFlag, this.reused) : endOld && this.posB == end ? endOld.matchingWidget(widget, sideFlag, this.reused) : null;
        if (!tile) {
          let dom = widget.render(this.wg);
          let flags = 16 | sideFlag;
          if (!widget.type.editable && setUneditable(dom))
            flags |= 1024;
          tile = new WidgetTile(widget, null, flags, dom);
          if (widget.type.connect)
            this.toConnect.push(tile);
        }
        this.new.addChild(tile);
      }
    });
  }
  findReusableTile(shape, reuse, strict) {
    if (reuse instanceof EltTile) {
      if (shape instanceof Elt && reuse.elt.tagName == shape.tagName && !this.reused.has(reuse) && (!strict || Attributes.eq(reuse.elt.attrs, shape.attrs)))
        return reuse;
      for (let ch of reuse.children)
        if (ch instanceof EltTile && ch.isNodeInner) {
          let found = this.findReusableTile(shape, ch, strict);
          if (found)
            return found;
        }
      return this.findReusableTile(shape, reuse.children, strict);
    } else if (reuse instanceof WidgetTile && shape instanceof Widget && !this.reused.has(reuse) && shape.eq(reuse.widget)) {
      return reuse;
    } else if (Array.isArray(reuse)) {
      for (let tile of reuse)
        if (tile.isNodeInner) {
          let found = this.findReusableTile(shape, tile, strict);
          if (found)
            return found;
        }
    }
    return null;
  }
  buildNodeShape(tag, length, shape, reuse, inEditable = true, afterContent = 0) {
    if (shape instanceof Elt) {
      let flags = (tag ? shape.hasContent ? 0 : 512 : 1 | (shape.hasContent ? 0 : 16)) | afterContent;
      if (inEditable && !shape.hasContent) {
        let contentEd = Attributes.get(shape.attrs, "contenteditable");
        if (contentEd == null && !/^(br|hr|img|input|wbr)$/i.test(shape.tagName)) {
          shape = Elt.create(shape.tagName, Attributes.merge(shape.attrs, ["contenteditable", "false"]), shape.children);
          flags |= 1024;
        } else if (contentEd == "false") {
          flags |= 1024;
        }
        inEditable = false;
      }
      let reusable, dom, strict = true;
      if (reusable = this.findReusableTile(shape, reuse, strict) || this.findReusableTile(shape, reuse, strict = false)) {
        this.reused.set(reusable, 2);
        dom = reusable.dom;
        if (reusable.flags & 16384)
          updateAttributes(dom, takeAttributes(reusable.dom), shape.attrs);
        else if (!strict)
          updateAttributes(dom, reusable.elt.attrs, shape.attrs);
      }
      let tile = EltTile.of(shape, tag, flags, tag ? length : 0, dom);
      let afterContentInner = 0;
      for (let ch of shape.children) {
        if (ch === 0) {
          afterContentInner = 4096;
          tile.flags |= 2;
        } else {
          tile.addChild(this.buildNodeShape(null, 0, typeof ch == "string" ? Widget.text.of(ch) : ch, reusable ? reusable.children : reuse, inEditable, afterContentInner));
        }
      }
      return tile;
    } else {
      let reusable, dom;
      if (reusable = this.findReusableTile(shape, reuse, false)) {
        this.reused.set(reusable, 2);
        dom = reusable.dom;
      } else {
        dom = shape.render(this.wg);
      }
      let flags = (tag ? 512 : 16 | 1) | afterContent;
      if (inEditable && !shape.type.editable && setUneditable(dom))
        flags |= 1024;
      let tile = new WidgetTile(shape, tag, flags, dom, tag ? length : 0);
      if (shape.type.connect)
        this.toConnect.push(tile);
      return tile;
    }
  }
  copyEltStructure(tile) {
    this.reused.set(tile, 2);
    let copy2 = EltTile.of(tile.elt, tile.tag, tile.flags, tile.boundary * 2, tile.dom);
    for (let child of tile.children)
      if (child.isNodeInner) {
        if (child.flags & 2048) {
          copy2.addChild(this.copyEltStructure(child));
        } else {
          this.reused.set(child, 1);
          copy2.addChild(child);
        }
      }
    return copy2;
  }
  ensureHackNodes() {
    if (this.new.isPlotContent || this.new.isWrapper) {
      let { tag } = this.new.nearestNode();
      if (this.new.isPlotContent && tag.isPlot && (tag.isTextblock || tag.type.isInline))
        this.ensureTrailingHackNode(this.new);
      if (tag.isPlot && !tag.inlineContent)
        this.ensureBlockSeparators(this.new);
    }
  }
  ensureTrailingHackNode(target) {
    let hasHack = -1, needsHack = true;
    for (let parent = target, i = parent.children.length; ; ) {
      if (i > 0) {
        let next = parent.children[--i];
        if (next.isNodeInner || next instanceof WidgetTile && !next.widget.type.inFlow) ;
        else if (next instanceof WidgetTile && next.widget == Widget.br && parent == target) {
          hasHack = i;
        } else if (next.dom.nodeName == "BR") {
          break;
        } else if (next instanceof CompositeTile && !next.isAtom) {
          parent = next;
          i = parent.children.length;
        } else {
          needsHack = false;
          break;
        }
      } else if (parent == target) {
        break;
      } else {
        i = parent.parent.children.indexOf(parent);
        parent = parent.parent;
      }
    }
    if (hasHack > -1) {
      if (!needsHack)
        target.children.splice(hasHack, 1);
    } else if (needsHack) {
      target.addChild(new WidgetTile(Widget.br, null, 16 | 64, Widget.br.render(this.wg)));
    }
  }
  ensureBlockSeparators(target) {
    for (let i = 0, prev = null; ; i++) {
      let next = i == target.children.length ? null : target.children[i];
      if (next && next.isNodeInner)
        continue;
      if (!next && !prev)
        break;
      if ((next || prev) && (!next || next.flags & 1024 && !(next.flags & 32)) && (!prev || prev.flags & 1024 && !(prev.flags & 64))) {
        let widget = new WidgetTile(Widget.blockImg, null, 16 | 64, Widget.blockImg.render(this.wg));
        target.putChild(widget, i++);
      }
      if (!next)
        break;
      prev = next;
    }
  }
  up() {
    this.ensureHackNodes();
    this.new = this.new.parent;
  }
  leaveNode() {
    for (let inNode = true; ; ) {
      if (!inNode && (this.new.isNode || this.new.isDoc))
        break;
      if (inNode && this.new.isNodeOuter)
        inNode = false;
      this.up();
    }
  }
  leaveWrappers() {
    while (!(this.new.isNode || this.new.isDoc))
      this.up();
  }
  openWrappers(wrappers, reuse) {
    for (let src of wrappers) {
      this.openWrapper(renderWrapper(src), src.spanning, reuse);
    }
  }
  openOldWrappers() {
    let found;
    let start = this.old.tile.isText ? this.old.parent : this.old;
    for (let { tile, parent } = start; !tile.isNode && !tile.isDoc; { tile, parent } = parent) {
      (found || (found = [])).push(tile);
    }
    if (found)
      for (let i = found.length - 1; i >= 0; i--) {
        this.openWrapper(found[i].elt, found[i].isSpanning, true);
      }
  }
  openWrapper(elt, spanning, reuse) {
    let span = spanning && this.enterSpanning(elt);
    if (span) {
      this.new = span;
    } else {
      let match = reuse ? this.old.matchingWrapper(elt, spanning, this.reused) : null;
      let tile = EltTile.of(elt, null, 8 | (spanning ? 4 : 0), 0, match);
      this.new.addChild(tile);
      this.new = tile;
    }
  }
  enterSpanning(elt) {
    let cur = this.new;
    for (let i = cur.children.length - 1; i >= 0; i--) {
      let prev = cur.children[i];
      if (prev.isPoint)
        continue;
      if (!prev.isSpanning || !prev.elt.eq(elt))
        break;
      if (prev.flags & 256) {
        let copy2 = cur.children[i] = EltTile.of(elt, null, prev.flags, 0, prev.dom);
        for (let ch of prev.children)
          copy2.addChild(ch);
        prev = copy2;
        prev.parent = cur;
      }
      for (let j = i + 1; j < cur.children.length; j++) {
        prev.addChild(cur.children[j]);
        cur.children.splice(j, 1);
      }
      return prev;
    }
    return null;
  }
  addText(text) {
    let last = this.new.lastChild;
    if (!(last instanceof TextTile) || last.isComposition) {
      this.new.addChild(TextTile.of(text));
    } else if (last.flags & 256) {
      this.new.children.pop();
      this.new.addChild(new TextTile(last.text + text, last.dom));
      this.reused.set(last, 2);
    } else {
      last.text += text;
      last.length += text.length;
    }
  }
  finish() {
    while (!(this.new instanceof DocTile))
      this.up();
    this.ensureHackNodes();
    return this.new;
  }
}
function takeAttributes(elt) {
  let attrs = [];
  for (let i = 0; i < elt.attributes.length; i++) {
    let { name, value } = elt.attributes[i];
    Attributes.push(attrs, name, value);
  }
  return attrs.length ? attrs : Attributes.none;
}
function updateAttributes(dom, a, b) {
  let changed = false;
  for (let iA = 0, iB = 0; ; ) {
    let match = false;
    if (iA < a.length && iB < b.length && a[iA] == b[iB]) {
      if (a[iA + 1] != b[iB + 1])
        dom.setAttribute(b[iB], b[iB + 1]);
      else
        match = true;
      iA += 2;
      iB += 2;
    } else if (iA < a.length && (iB == b.length || a[iA] < b[iB])) {
      dom.removeAttribute(a[iA]);
      iA += 2;
    } else if (iB < b.length) {
      dom.setAttribute(b[iB], b[iB + 1]);
      iB += 2;
    } else {
      break;
    }
    if (!match)
      changed = true;
  }
  return changed;
}
class Coords {
  ref;
  rect;
  constructor(ref, rect) {
    this.ref = ref;
    this.rect = rect;
  }
}
function coordsAtPos(wg2, pos, assoc) {
  let textblock = wg2.state.doc.resolve(pos).textblockParent;
  let map = textblock ? wg2.state.textblockMap(textblock) : null;
  if (textblock && textblock.node.contentLength && (pos == textblock.start && assoc < 0 || pos == textblock.end && assoc > 0)) {
    let span = map.order[pos == textblock.start ? 0 : map.order.length - 1];
    if (span.ltr != map.ltr)
      pos = textblock.start + (pos == textblock.start ? span.to : span.from);
    else
      assoc = -assoc;
  }
  let { offset, tile, pos: tilePos } = wg2.docTile.resolve(pos, assoc);
  if (tile instanceof TextTile) {
    let from = offset, to = offset;
    let side = from == 0 ? -1 : from == tile.length ? 1 : -assoc;
    if (side < 0)
      to++;
    else
      from--;
    return new Coords(tile, flattenV(singleRect(textRange(tile.dom, from, to), side, true), side < 0 == ltrAt(wg2.state, pos, assoc, map)));
  }
  let tagTile = tile;
  while (!tagTile.tag)
    tagTile = tagTile.parent;
  let horizontal = tagTile.tag.isPlot && tagTile.tag.type.orientation == "column";
  if (tile instanceof WidgetTile) {
    let after = pos > tilePos + tile.length / 2;
    if (tile.widget.type.inFlow) {
      let rect2 = singleRect(tile.dom, after ? 1 : -1);
      if (rect2.width || rect2.height)
        return new Coords(tile, horizontal ? flattenH(rect2, !after) : flattenV(rect2, ltrAt(wg2.state, pos, 1, map) == !after));
    }
    if (!tile.parent)
      return new Coords(tile, new DOMRect());
    offset = tile.parent.children.indexOf(tile) + (after ? 1 : 0);
    tile = tile.parent;
    assoc = after ? 1 : -1;
  }
  for (let pass = 0; pass < 2; pass++) {
    if (pass == (assoc < 0 ? 0 : 1)) {
      for (let i = offset; i > 0; i--) {
        let before = tile.children[i - 1];
        if (before instanceof WidgetTile && !before.widget.type.inFlow)
          continue;
        if (before.dom.nodeName == "BR")
          break;
        let rect2 = singleRect(before.dom, 1);
        if (rect2.width || rect2.height)
          return new Coords(before, horizontal ? flattenH(rect2, false) : flattenV(rect2, !ltrAt(wg2.state, pos, 1, map)));
      }
    } else {
      for (let i = offset; i < tile.children.length; i++) {
        let after = tile.children[i];
        if (after instanceof WidgetTile && !after.widget.type.inFlow)
          continue;
        let rect2 = singleRect(after.dom, -1);
        if (rect2.width || rect2.height)
          return new Coords(after, horizontal ? flattenH(rect2, true) : flattenV(rect2, ltrAt(wg2.state, pos, 1, map)));
      }
    }
  }
  let rect = singleRect(tile.dom, -assoc);
  return new Coords(tile, horizontal ? flattenH(rect, assoc < 0) : flattenV(rect, assoc < 0));
}
function flattenV(rect, left) {
  return rect.width ? new DOMRect(left ? rect.left : rect.right, rect.top, 0, rect.height) : rect;
}
function flattenH(rect, top2) {
  return rect.height ? new DOMRect(rect.left, top2 ? rect.top : rect.bottom, rect.width, 0) : rect;
}
let nav = typeof navigator != "undefined" ? navigator : { userAgent: "", vendor: "", platform: "" };
let doc = typeof document != "undefined" ? document : { documentElement: { style: {} } };
const edge = /* @__PURE__ */ (() => /Edge\/(\d+)/.exec(nav.userAgent))();
const gecko = /* @__PURE__ */ (() => !edge && /gecko\/(\d+)/i.test(nav.userAgent))();
const chrome = /* @__PURE__ */ (() => !edge && /Chrome\/(\d+)/.exec(nav.userAgent))();
const webkit = /* @__PURE__ */ (() => "webkitFontSmoothing" in doc.documentElement.style)();
const safari = /* @__PURE__ */ (() => !edge && /Apple Computer/.test(nav.vendor))();
const ios = /* @__PURE__ */ (() => safari && (/Mobile\/\w+/.test(nav.userAgent) || nav.maxTouchPoints > 2))();
var browser = /* @__PURE__ */ (() => ({
  mac: ios || /Mac/.test(nav.platform),
  windows: /Win/.test(nav.platform),
  linux: /Linux|X11/.test(nav.platform),
  gecko_version: gecko ? +(/Firefox\/(\d+)/.exec(nav.userAgent) || [0, 0])[1] : 0,
  chrome: !!chrome,
  chrome_version: chrome ? +chrome[1] : 0,
  ios,
  android: /Android\b/.test(nav.userAgent),
  webkit,
  webkit_version: webkit ? +(/\bAppleWebKit\/(\d+)/.exec(nav.userAgent) || [0, 0])[1] : 0,
  safari,
  safari_version: safari ? +(/\bVersion\/(\d+(\.\d+)?)/.exec(nav.userAgent) || [0, 0])[1] : 0
}))();
const clipboardOutputFilter = /* @__PURE__ */ GardState.Facet.define({
  name: "clipboardOutputFilter"
});
const clipboardOutputHTMLFilter = /* @__PURE__ */ GardState.Facet.define({
  name: "clipboardOutputHTMLFilter"
});
const clipboardTextSerializer = /* @__PURE__ */ GardState.Facet.define({ name: "clipboardTextSerializer" });
const clipboardOutputTextFilter = /* @__PURE__ */ GardState.Facet.define({
  name: "clipboardOutputTextFilter"
});
const clipboardInputFilter = /* @__PURE__ */ GardState.Facet.define({
  name: "clipboardInputFilter"
});
const clipboardInputHTMLFilter = /* @__PURE__ */ GardState.Facet.define({
  name: "clipboardInputHTMLFilter"
});
const clipboardTextParser = /* @__PURE__ */ GardState.Facet.define({
  name: "clipboardTextParser"
});
const clipboardInputTextFilter = /* @__PURE__ */ GardState.Facet.define({
  name: "clipboardInputTextFilter"
});
function writeClipboard(state, slice, data) {
  for (let filter of state.facet(clipboardOutputFilter))
    slice = filter(slice, state);
  let includeContext = 0;
  for (let i = 0; i < slice.context.length; i++) {
    let next = slice.context[i];
    if (next.type.defining && (!includeContext || next.type != slice.context[includeContext - 1].type))
      includeContext = i + 1;
    else if (next.type.defining || !next.isTextblock)
      break;
  }
  let doc2 = detachedDoc(), dom = serialize.slice(slice, {
    includeContext,
    openAttr: "wg-open"
  }).toDOM();
  let needsWrap;
  while (dom.firstChild && isElt(dom.firstChild) && (needsWrap = wrapMap[dom.firstChild.nodeName.toLowerCase()])) {
    for (let i = needsWrap.length - 1; i >= 0; i--) {
      let wrapper = doc2.createElement(needsWrap[i]);
      wrapper.setAttribute("wg-wrap", "true");
      while (dom.firstChild)
        wrapper.appendChild(dom.firstChild);
      dom.appendChild(wrapper);
    }
  }
  let tagElt = dom.firstChild;
  if (!tagElt || !isElt(tagElt))
    tagElt = dom.insertBefore(document.createElement("span"), dom.firstChild);
  tagElt.setAttribute("wg-content", "true");
  let wrap = doc2.createElement("div");
  wrap.appendChild(dom);
  let html = wrap.innerHTML;
  for (let filter of state.facet(clipboardOutputHTMLFilter))
    html = filter(html, state);
  data.setData("text/html", html);
  let text;
  for (let serialize2 of state.facet(clipboardTextSerializer)) {
    if ((text = serialize2(slice, state)) != null)
      break;
  }
  if (text == null)
    text = slice.textContent({ blockSeparator: "\n\n" });
  for (let filter of state.facet(clipboardOutputTextFilter))
    text = filter(text, state);
  data.setData("text/plain", text);
}
function isOpen(elt) {
  return elt.getAttribute("wg-open") || "";
}
function readClipboard(state, html, text, targetContext, plain) {
  let slice;
  if (text && (targetContext.parent.type.hasRole(Node.Role.Code) || !html || plain)) {
    for (let filter of state.facet(clipboardInputTextFilter))
      text = filter(text, state);
    slice = readClipboardText(state, text, targetContext, plain);
  } else if (!html) {
    return null;
  } else {
    for (let filter of state.facet(clipboardInputHTMLFilter))
      html = filter(html, state);
    let dom = readHTML(html);
    if (browser.webkit)
      restoreReplacedSpaces(dom);
    let fromWordgard = dom.querySelector("[wg-content=true]");
    if (fromWordgard && fromWordgard.tagName == "SPAN" && !fromWordgard.firstChild)
      fromWordgard.remove();
    slice = parse.slice(state.schema, dom, {
      collapseWhiteSpace: !fromWordgard,
      isOpen: fromWordgard ? isOpen : (e, tag) => tag.type.isolating ? "" : "start end",
      ruleSet: state.parseRules
    });
  }
  for (let filter of state.facet(clipboardInputFilter))
    slice = filter(slice, state);
  return slice;
}
function readClipboardText(state, text, context, plain) {
  if (!plain)
    for (let parser of state.facet(clipboardTextParser)) {
      let slice = parser(text, state);
      if (slice)
        return slice;
    }
  let marks = plain ? [] : context.marks();
  if (context.parent.type.hasRole(Node.Role.Code))
    return Slice.of([Leaf.text(text.replace(/\r?\n|\r/g, "\n"), marks)]);
  let lines = text.split(/(?:\r\n?|\n)+/);
  let content = lines[0] ? [Leaf.text(lines[0], marks)] : [];
  if (lines.length == 1)
    return Slice.of(content);
  let parent = (context.parent.node.inlineContent ? context.parent.parent || context.parent : context.parent).tag;
  let wrapping = state.schema.findWrapping(parent.type, Leaf.Text);
  if (!wrapping || !wrapping.length)
    return Slice.of([Leaf.text(text.replace(/\r?\n|\r/g, " "), marks)]);
  let wrapper = wrapping[wrapping.length - 1];
  content.push(Plot.End);
  for (let i = 1; i < lines.length - 1; i++)
    content.push(wrapper.create(lines[i] ? [Leaf.text(lines[i], marks)] : []));
  content.push(wrapper);
  let last = lines[lines.length - 1];
  if (last)
    content.push(Leaf.text(last, marks));
  return Slice.of(content);
}
const wrapMap = {
  __proto__: null,
  thead: ["table"],
  tbody: ["table"],
  tfoot: ["table"],
  caption: ["table"],
  colgroup: ["table"],
  col: ["table", "colgroup"],
  tr: ["table", "tbody"],
  td: ["table", "tbody", "tr"],
  th: ["table", "tbody", "tr"]
};
let _detachedDoc = null;
function detachedDoc() {
  return _detachedDoc || (_detachedDoc = document.implementation.createHTMLDocument("title"));
}
function readHTML(html) {
  let metas = /^(\s*<meta [^>]*>)*/i.exec(html), m;
  if (metas)
    html = html.slice(metas[0].length);
  while (m = /<(?:html|body|\/head)\b[^>]*>\n?/.exec(html))
    html = html.slice(m.index + m[0].length);
  let suffix = /\n?<\/(?:html|body)>/.exec(html);
  if (suffix)
    html = html.slice(0, suffix.index);
  let elt = detachedDoc().createElement("div");
  let firstTag = /<([a-z][^>\s]+)/i.exec(html), wrap;
  if (wrap = firstTag && wrapMap[firstTag[1].toLowerCase()])
    html = wrap.map((n) => "<" + n + ">").join("") + html + wrap.map((n) => "</" + n + ">").reverse().join("");
  elt.innerHTML = trustedHTML(html);
  if (wrap)
    for (let i = 0; i < wrap.length; i++)
      elt = elt.querySelector(wrap[i]) || elt;
  return elt;
}
function restoreReplacedSpaces(dom) {
  let nodes = dom.querySelectorAll(browser.chrome ? "span:not([class]):not([style])" : "span.Apple-converted-space");
  for (let i = 0; i < nodes.length; i++) {
    let node = nodes[i];
    if (node.childNodes.length == 1 && node.textContent == " " && node.parentNode)
      node.parentNode.replaceChild(dom.ownerDocument.createTextNode(" "), node);
  }
}
const theme$1 = /* @__PURE__ */ GardState.Facet.define({
  name: "theme",
  combine: (strs) => strs.join(" ")
});
const colorScheme = /* @__PURE__ */ GardState.Facet.define({
  name: "colorScheme",
  combine: (values) => values.length ? values[0] : "light"
});
const styleID = /* @__PURE__ */ StyleModule.newName(), baseLightID = /* @__PURE__ */ StyleModule.newName(), baseDarkID = /* @__PURE__ */ StyleModule.newName();
const lightDarkIDs = { "&light": "." + baseLightID, "&dark": "." + baseDarkID };
function buildTheme(main, spec, scopes) {
  return new StyleModule(spec, {
    finish(sel) {
      return /&/.test(sel) ? sel.replace(/&\w*/, (m) => {
        if (m == "&")
          return main;
        if (!scopes || !scopes[m])
          throw new RangeError(`Unsupported selector: ${m}`);
        return scopes[m];
      }) : main + " " + sel;
    }
  });
}
const baseStyles = /* @__PURE__ */ buildTheme("." + styleID, {
  "&": {
    "--wg-highlight-color": "#6af",
    "--wg-dialog-font": "90% sans-serif",
    position: "relative",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    border: "1px solid var(--wg-border-color)"
  },
  "&.wg-focused": {
    outline: "1px solid var(--wg-highlight-color)",
    "& > wg-scroller > wg-cursor-layer": {
      animation: "steps(1) wg-blink 1.2s infinite"
    },
    "& > wg-scroller > wg-cursor-layer wg-cursor": {
      display: "block"
    },
    "& > wg-scroller > wg-content": {
      caretColor: "transparent"
    }
  },
  "&light": {
    "--wg-panel-color": "white",
    "--wg-border-color": "#cacacb"
  },
  "&dark": {
    "--wg-panel-color": "#030303",
    "--wg-border-color": "#444"
  },
  "wg-scroller": {
    display: "flex",
    alignItems: "stretch",
    height: "100%",
    overflowX: "auto",
    position: "relative",
    zIndex: 0
  },
  "wg-content": {
    display: "block",
    flex: "auto",
    margin: 0,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    wordBreak: "break-word",
    boxSizing: "border-box",
    padding: "4px 12px",
    outline: "none"
  },
  "wg-cursor-layer": {
    display: "block",
    position: "absolute",
    left: 0,
    top: 0,
    contain: "size style",
    "& > *": {
      position: "absolute"
    },
    pointerEvents: "none",
    zIndex: 100
  },
  "@keyframes wg-blink": { "0%": {}, "50%": { opacity: 0 }, "100%": {} },
  "@keyframes wg-blink2": { "0%": {}, "50%": { opacity: 0 }, "100%": {} },
  "wg-cursor": {
    pointerEvents: "none",
    display: "none"
  },
  ".wg-cursor-v": {
    borderLeft: "1.8px solid currentColor",
    marginLeft: "-0.9px"
  },
  ".wg-cursor-v.wg-cursor-bold": {
    borderLeft: "2.4px solid currentColor",
    marginLeft: "-1.2px"
  },
  ".wg-cursor-v.wg-cursor-italic": {
    transform: "rotate(10deg)"
  },
  ".wg-cursor-h": {
    borderTop: "1.8px solid currentColor",
    marginTop: "-0.9px"
  },
  ".wg-selected-node": {
    outline: "2px solid #68f",
    "&::selection, & *::selection": {
      backgroundColor: "transparent"
    }
  },
  ".wg-buffer": {
    verticalAlign: "bottom",
    height: "1em",
    display: "inline"
  },
  ".wg-blockBuffer": {
    position: "absolute"
  },
  "wg-placeholder": {
    opacity: "0.6",
    display: "inline-block",
    verticalAlign: "top",
    userSelect: "none"
  },
  "wg-dropcursor": {
    pointerEvents: "none",
    position: "absolute",
    "&.wg-vertical": {
      borderLeft: "1.2px solid black",
      marginLeft: "-0.6px"
    },
    "&.wg-horizontal": {
      borderTop: "1.2px solid black",
      marginTop: "-0.6px"
    }
  },
  "wg-announced": {
    position: "fixed",
    top: "-10000px"
  },
  "@media print": {
    "wg-announced": { display: "none" }
  },
  "wg-panels": {
    display: "block",
    boxSizing: "border-box",
    position: "sticky",
    left: 0,
    right: 0,
    zIndex: 200,
    backgroundColor: "var(--wg-panel-color)",
    font: "var(--wg-dialog-font)"
  },
  ".wg-panels-raised": { zIndex: 450 },
  ".wg-panels-top": { top: "0" },
  ".wg-panels-bottom": { bottom: "0" },
  dialog: {
    font: "var(--wg-dialog-font)",
    padding: "7px 22px 7px 8px",
    minWidth: "120px",
    border: "1px solid var(--wg-border-color)",
    borderRadius: "5px",
    boxShadow: "0 0 8px 0 rgba(128, 128, 128, 0.2)",
    inset: "unset",
    "&.wg-free-dialog": {
      position: "fixed"
    }
  },
  "h3.wg-dialog-title": {
    fontSize: "90%",
    fontWeight: "bold",
    textAlign: "center",
    margin: "0 0 0.8em"
  },
  "dialog label, dialog .wg-label": {
    fontSize: "90%"
  },
  ".wg-dialog-close": {
    position: "absolute",
    top: "3px",
    right: "4px",
    backgroundColor: "inherit",
    border: "none",
    font: "inherit",
    fontSize: "14px",
    padding: "0"
  },
  ".wg-dialog-button": {
    color: "inherit",
    padding: "3px 9px",
    border: "none",
    borderRadius: "3px"
  },
  "&light .wg-dialog-button": {
    backgroundColor: "#eaeaea",
    "&:active": {
      backgroundColor: "#ddd"
    }
  },
  "&dark .wg-dialog-button": {
    backgroundColor: "#333",
    "&:active": {
      backgroundColor: "#222"
    }
  },
  ".wg-key-help": {
    padding: "15px 4px 4px",
    maxWidth: "350px"
  },
  ".wg-key-list": {
    padding: "11px",
    outline: "none",
    maxHeight: "calc(min(70vh, 300px))",
    overflowY: "auto",
    display: "grid",
    gridTemplateColumns: "max-content auto",
    gap: "8px 15px",
    "& h4": {
      gridColumn: "span 2",
      margin: "0.5em 0",
      fontSize: "110%"
    }
  }
}, lightDarkIDs);
function setDOMSelection(wg2) {
  let { anchor, head, anchorSide, headSide } = wg2.state.selection;
  let anchorDOM = wg2.docTile.resolve(anchor, anchorSide);
  let headDOM = head == anchor ? anchorDOM : wg2.docTile.resolve(head, headSide);
  let domSel = getSelection(wg2.root);
  if (!domSel)
    return;
  if (domSel.focusNode && isEquivalentPosition(anchorDOM.dom, anchorDOM.offset, domSel.anchorNode, domSel.anchorOffset) && isEquivalentPosition(headDOM.dom, headDOM.offset, domSel.focusNode, domSel.focusOffset))
    return;
  domSel.collapse(anchorDOM.dom, anchorDOM.offset);
  let failed = false;
  if (anchor != head)
    try {
      domSel.extend(headDOM.dom, headDOM.offset);
    } catch (_) {
      failed = true;
    }
  if (!failed)
    wg2.observer.setSelectionRange(anchorDOM, headDOM);
}
function readDOMSelection(wg2, range) {
  let anchor = wg2.posAtDOM(range.anchorNode, range.anchorOffset);
  let head = range.anchorNode == range.focusNode && range.anchorOffset == range.focusOffset ? anchor : wg2.posAtDOM(range.focusNode, range.focusOffset);
  return GardSelection.range(anchor, head);
}
function selectionFromTouch(event, wg2) {
  let pos = wg2.posAtCoords({ x: event.touches[0].clientX, y: event.touches[0].clientY });
  if (pos.target != null) {
    let target = wg2.state.doc.nodeAt(pos.target);
    if (target && target.type.isSelectable && wg2.state.isAtom(target.type))
      return GardSelection.node(pos.target, target);
  }
  return GardSelection.near(wg2.state, pos.pos, pos.side);
}
function rangeForClick(wg2, pos, type) {
  if (type < 3 && pos.target != null) {
    let target = wg2.state.doc.nodeAt(pos.target);
    if (target && target.type.isSelectable && wg2.state.isAtom(target.type))
      return GardSelection.node(pos.target, target);
  }
  if (type == 1) {
    return GardSelection.near(wg2.state, pos.pos, pos.side, pos.side);
  } else if (type == 2) {
    let group = wg2.state.groupAt(pos.pos, 0);
    return group ? GardSelection.undirectionalRange(group.from, group.to) : GardSelection.near(wg2.state, pos.pos, pos.side);
  } else {
    let cx = wg2.state.doc.resolve(pos.pos), block = cx.textblockParent;
    if (block)
      return GardSelection.undirectionalRange(block.start, block.end);
    else
      return GardSelection.near(wg2.state, pos.pos, pos.side);
  }
}
const Y_STEP = 2;
function moveVertically(wg2, start, forward, distance = 0, selectNode = false) {
  let editorRect = wg2.contentDOM.getBoundingClientRect();
  let coords = wg2.coordsAtPos(start.head, start.headSide);
  let baseLTR = wg2.state.textLTR;
  let goalColumn = start.goalColumn ?? (baseLTR ? coords.left - editorRect.left : editorRect.right - coords.left);
  let x = baseLTR ? editorRect.left + goalColumn : editorRect.right - goalColumn;
  let y = forward ? coords.bottom + distance : coords.top - distance, startY = y;
  for (let scan = start.head; ; ) {
    let pos = wg2.state.doc.resolve(scan), block = pos.textblockParent;
    if (block) {
      let blockTile = block.parent ? wg2.docTile.nodeTile(block.before) : wg2.docTile;
      let rect = blockTile.dom.getBoundingClientRect();
      if (forward ? y < rect.top : y > rect.bottom)
        y = forward ? rect.top : rect.bottom;
      while (forward ? rect.bottom >= y : rect.top <= y) {
        let found = blockTile.posAtCoords(wg2.viewState.flushedState, x, y);
        if (!found.vertOutside && found.pos != start.head)
          return GardSelection.cursor(found.pos, found.side, goalColumn);
        y += forward ? Y_STEP : -Y_STEP;
      }
      if (!block.parent)
        return null;
      scan = forward ? block.after - 1 : block.before + 1;
    }
    let nextTarget = findTargetVertically(wg2, scan, forward, x, goalColumn, selectNode);
    if (nextTarget == null)
      return null;
    if (typeof nextTarget == "number") {
      scan = nextTarget;
    } else {
      let coords2 = nextTarget instanceof GardSelection.Node ? wg2.coordsForElement(nextTarget.from) : wg2.coordsAtPos(nextTarget.head);
      if (coords2 && (forward ? coords2.top >= startY : coords2.bottom <= startY))
        return nextTarget;
      scan = nextTarget.to;
    }
  }
}
function findTargetVertically(wg2, from, forward, x, goal, allowNode) {
  let { parent, index, pos } = wg2.state.doc.resolve(from), entering = false;
  let nextNormal = GardSelection.cursor(from).nextNormalCursor(wg2.state, forward);
  for (; ; ) {
    if (nextNormal && nextNormal.head == pos)
      return GardSelection.cursor(nextNormal.head, nextNormal.headSide, goal);
    if ((forward ? index == parent.content.length : !index) || parent.type.orientation == "row" && !entering) {
      if (!parent.parent)
        return null;
      index = parent.index + (forward ? 1 : 0);
      pos = forward ? parent.after : parent.before;
      parent = parent.parent;
      entering = false;
    } else {
      let next = parent.content[index - (forward ? 0 : 1)];
      let nextPos = pos - (forward ? 0 : next.length);
      if (next.isLeaf || wg2.state.isAtom(next.type)) {
        if (allowNode && next.type.isSelectable && wg2.state.isAtom(next.type))
          return GardSelection.Node.create(nextPos, next, goal);
        index += forward ? 1 : -1;
        pos += (forward ? 1 : -1) * next.length;
        continue;
      }
      let node = Pos.Plot.create(parent, next, nextPos, index - (forward ? 0 : 1));
      if (!next.inlineContent && next.type.orientation == "row") {
        let closest = -1, closestPos = -1, closestDist = -1;
        for (let chPos = nextPos + 1, i = 0; i < next.content.length; i++) {
          let ch = next.content[i];
          let tile = wg2.docTile.nodeTile(chPos);
          let rect = tile.dom.getBoundingClientRect();
          let dist2 = x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
          if (closestDist < 0 || dist2 < closestDist) {
            closestDist = dist2;
            closest = i + (forward ? 0 : 1);
            closestPos = chPos + (forward ? 0 : ch.length);
          }
          chPos += ch.length;
        }
        parent = node;
        index = closest;
        pos = closestPos;
        entering = true;
      } else if (next.isTextblock) {
        return forward ? node.start : node.end;
      } else {
        parent = node;
        index = forward ? 0 : next.content.length;
        pos += forward ? 1 : -1;
      }
    }
  }
}
function moveToLineBoundary(wg2, start, forward) {
  let block = wg2.state.doc.resolve(start.head).textblockParent;
  if (!block)
    return null;
  let startCoords = wg2.coordsAtPos(start.head, start.headSide);
  let ltr = wg2.state.textblockLTR(block.node);
  let y = (startCoords.top + startCoords.bottom) / 2, left = forward != ltr;
  let { pos, side } = wg2.posAtCoords({ x: left ? -1e7 : 1e7, y });
  if (pos < block.start || pos > block.end) {
    let blockRect = wg2.docTile.nodeTile(block.before).dom.getBoundingClientRect();
    let result = wg2.posAtCoords({ x: left ? blockRect.left + 0.2 : blockRect.right - 0.2, y });
    if (result.pos < block.start) {
      pos = block.start;
      side = -1;
    } else if (result.pos > block.end) {
      pos = block.end;
      side = 1;
    } else {
      ({ pos, side } = result);
    }
  }
  return GardSelection.cursor(pos, side);
}
const observeOptions = {
  childList: true,
  characterData: true,
  subtree: true,
  attributes: true,
  characterDataOldValue: true
};
class DOMObserver {
  wg;
  dom;
  win = null;
  observer;
  active = false;
  selectionRange = new DOMSelectionState();
  selectionChanged = false;
  resizeTimeout = -1;
  queue = [];
  dirty = null;
  scrollTargets = [];
  resizeScroll = null;
  darkThemeQuery = null;
  constructor(wg2) {
    this.wg = wg2;
    this.dom = wg2.contentDOM;
    this.observer = new MutationObserver((mutations) => {
      for (let mut of mutations)
        this.queue.push(mut);
      this.wg.scheduleFlush();
    });
    this.onSelectionChange = this.onSelectionChange.bind(this);
    this.onResize = this.onResize.bind(this);
    this.onScroll = this.onScroll.bind(this);
    this.onColorSchemeChange = this.onColorSchemeChange.bind(this);
    if (typeof ResizeObserver == "function") {
      let lastFlushSeen = 0;
      this.resizeScroll = new ResizeObserver(() => {
        if (this.wg.lastFlush != lastFlushSeen) {
          lastFlushSeen = this.wg.lastFlush;
          this.onResize();
        }
      });
    }
    this.readSelectionRange();
  }
  connect() {
    this.observer.observe(this.dom, observeOptions);
    this.resizeScroll?.observe(this.dom);
    for (let dom = this.dom; dom; ) {
      if (isElt(dom)) {
        this.scrollTargets.push(dom);
        dom.addEventListener("scroll", this.onScroll);
        dom = dom.assignedSlot || dom.parentNode;
      } else if (dom.nodeType == 11) {
        dom = dom.host;
      } else {
        break;
      }
    }
    let win = this.win = this.wg.win;
    win.addEventListener("resize", this.onResize);
    win.addEventListener("scroll", this.onScroll);
    win.document.addEventListener("selectionchange", this.onSelectionChange);
    if (typeof win.matchMedia == "function") {
      this.darkThemeQuery = win.matchMedia("(prefers-color-scheme: dark)");
      this.onColorSchemeChange();
      this.darkThemeQuery.addEventListener("change", this.onColorSchemeChange);
    }
  }
  disconnect() {
    this.observer.disconnect();
    this.resizeScroll?.disconnect();
    for (let dom of this.scrollTargets)
      dom.removeEventListener("scroll", this.onScroll);
    this.scrollTargets = [];
    clearTimeout(this.resizeTimeout);
    if (this.win) {
      this.win.removeEventListener("scroll", this.onScroll);
      this.win.removeEventListener("resize", this.onResize);
      this.win.document.removeEventListener("selectionchange", this.onSelectionChange);
      this.win = null;
    }
    if (this.darkThemeQuery) {
      this.darkThemeQuery.removeEventListener("change", this.onColorSchemeChange);
      this.darkThemeQuery = null;
    }
  }
  onScroll(e) {
    this.wg.inputState.runHandlers("scroll", e);
  }
  onResize() {
    if (this.resizeTimeout < 0)
      this.resizeTimeout = setTimeout(() => {
        this.resizeTimeout = -1;
        this.wg.scheduleFlush();
      }, 50);
  }
  onColorSchemeChange() {
    this.wg.configureColorScheme(this.darkThemeQuery.matches ? "dark" : "light");
  }
  onSelectionChange() {
    this.readSelectionRange();
    if (this.selectionChanged)
      this.wg.scheduleFlush();
  }
  pollSelection() {
    let { wg: wg2 } = this;
    if (this.selectionChanged && (wg2.hasFocus || !wg2.focusable) && hasSelection(wg2.contentDOM, this.selectionRange)) {
      if (wg2.inputState.lastFocus > Date.now() - 200 && wg2.inputState.lastTouchTime < Date.now() - 300 && atElementStart(this.wg.contentDOM, this.selectionRange)) {
        wg2.inputState.lastFocus = 0;
        return;
      }
      this.selectionChanged = false;
      let fromTouch = wg2.inputState.lastTouchTime > Date.now() - 100;
      let sel = readDOMSelection(wg2, this.selectionRange);
      if (!sel.eqPos(wg2.state.selection)) {
        let userEvent = "select";
        if (fromTouch) {
          userEvent = "select.pointer";
          let event = wg2.inputState.lastTouchEvent;
          if (event.touches.length == 1 && sel.isCursor)
            sel = selectionFromTouch(event, wg2);
        }
        wg2.dispatch({ selection: sel, userEvent });
      }
    }
  }
  readSelectionRange() {
    let { wg: wg2 } = this;
    let selection = getSelection(wg2.root);
    if (!selection)
      return false;
    let range = selection;
    if (browser.safari && wg2.root.nodeType == 11 && wg2.root.activeElement == this.dom) {
      let selRange = selection.getComposedRanges(wg2.root)[0];
      if (selRange)
        range = buildSelectionRangeFromRange(wg2, selRange);
    }
    if (!range || !range.focusNode || this.selectionRange.eq(range))
      return false;
    let context = range.anchorNode && wg2.docTile.nearest(range.anchorNode);
    if (context instanceof WidgetTile || !context)
      return false;
    this.selectionRange.setRange(range);
    return this.selectionChanged = true;
  }
  setSelectionRange(anchor, head) {
    this.selectionRange.set(anchor.dom, anchor.offset, head.dom, head.offset);
    this.selectionChanged = false;
  }
  ignore(f) {
    let result = f();
    this.clear();
    return result;
  }
  clear() {
    this.takeRecords();
    this.readSelectionRange();
    this.selectionChanged = false;
  }
  takeRecords() {
    for (let mut of this.observer.takeRecords())
      this.queue.push(mut);
    let records = this.queue;
    if (records.length)
      this.queue = [];
    return records;
  }
  addDirtyRange(from, to) {
    addRange(this.dirty || (this.dirty = []), from, to);
  }
  processRecords(records) {
    for (let record of records) {
      let range = this.findMutation(record);
      if (range)
        this.addDirtyRange(range[0], range[1]);
    }
  }
  findMutation(record) {
    let tile = this.wg.docTile.nearest(record.target);
    if (!tile || tile.ignoreMutations)
      return null;
    tile.markDirty();
    if (record.type == "attributes" || record.type == "characterData") {
      if (tile == this.wg.docTile) {
        return null;
      } else if (tile.dom == record.target) {
        if (!tile.isNodeInner)
          return [tile.posBefore, tile.posAfter];
        while (tile.parent && tile.isNodeInner)
          tile = tile.parent;
        if (tile.isDoc)
          return null;
        let nodePos = tile.posBefore;
        return [nodePos, nodePos + 1];
      } else {
        return childRange(tile, record);
      }
    } else if (record.type == "childList") {
      return childRange(tile, record);
    } else {
      return null;
    }
  }
  takeDirty() {
    this.processRecords(this.takeRecords());
    let { dirty } = this;
    this.dirty = null;
    return dirty;
  }
}
function childRange(tile, record) {
  let childBefore = findChild$1(tile, record.previousSibling || record.target.previousSibling, -1);
  let childAfter = findChild$1(tile, record.nextSibling || record.target.nextSibling, 1);
  return [
    childBefore ? tile.posBeforeChild(childBefore) + childBefore.length : tile.posAtStart,
    childAfter ? tile.posBeforeChild(childAfter) : tile.posAtEnd
  ];
}
function findChild$1(elt, dom, dir) {
  while (dom) {
    let cur = Tile.get(dom);
    if (cur && cur.parent == elt)
      return cur;
    let parent = dom.parentNode;
    dom = parent != elt.dom ? parent : dir > 0 ? dom.nextSibling : dom.previousSibling;
  }
  return null;
}
function buildSelectionRangeFromRange(wg2, range) {
  let anchorNode = range.startContainer, anchorOffset = range.startOffset;
  let focusNode = range.endContainer, focusOffset = range.endOffset;
  let curAnchor = wg2.docTile.resolve(wg2.state.selection.anchor, -1);
  if (isEquivalentPosition(curAnchor.dom, curAnchor.offset, focusNode, focusOffset))
    [anchorNode, anchorOffset, focusNode, focusOffset] = [focusNode, focusOffset, anchorNode, anchorOffset];
  return { anchorNode, anchorOffset, focusNode, focusOffset };
}
class KeyBinding {
  spec;
  extension;
  constructor(spec) {
    this.spec = spec;
    this.extension = KeyBinding.source.of(this);
  }
  static of(spec) {
    return new KeyBinding(spec);
  }
  toString() {
    return `KeyBinding:${this.spec.key || this.spec.char || "??"}`;
  }
}
KeyBinding = /* @__PURE__ */ (function(KeyBinding2) {
  function handle(wg2, event) {
    let map = getKeymap(wg2.state);
    return runHandlers(map, event, wg2);
  }
  KeyBinding2.handle = handle;
  KeyBinding2.keymap = GardState.Field.Derived.define((s) => {
    let bindings = s.facet(KeyBinding2.source);
    return s.facet(KeyBinding2.useDefaultKeymap) ? bindings.concat(KeyBinding2.defaultKeymap) : bindings;
  });
  KeyBinding2.source = GardState.Facet.define({
    name: "keyBinding",
    enables: KeyBinding2.keymap
  });
  KeyBinding2.useDefaultKeymap = GardState.Facet.define({
    name: "useDefaultKeymap",
    combine: (input) => input.length ? input[0] : true
  });
  class Group {
    description;
    rank;
    constructor(description, rank) {
      this.description = description;
      this.rank = rank;
    }
    static define(spec) {
      return new Group(spec.description, spec.rank || 1e3);
    }
    static Inline = new Group(phrases.ref("group_inline"), 20);
    static Block = new Group(phrases.ref("group_block"), 30);
    static History = new Group(phrases.ref("group_history"), 70);
  }
  KeyBinding2.Group = Group;
  function lookupByDescription(state, desc) {
    return getDescMap(state).get(desc) || null;
  }
  KeyBinding2.lookupByDescription = lookupByDescription;
  KeyBinding2.defaultKeymap = [
    { key: "Enter", run: enter },
    {
      key: "Shift-Enter",
      run: insertLineBreak,
      description: phrases.ref("insert_break"),
      group: Group.Inline
    },
    { key: "Backspace", run: Command.bind(deleteUnit, "backward") },
    { key: "Delete", run: Command.bind(deleteUnit, "forward") },
    { key: "Ctrl-Backspace", mac: "Alt-Backspace", run: Command.bind(deleteWord, "backward") },
    { key: "Ctrl-Delete", mac: "Alt-Delete", run: Command.bind(deleteWord, "forward") },
    { mac: "Cmd-Backspace", run: Command.bind(deleteToLineEnd, "backward") },
    { mac: "Cmd-Delete", run: Command.bind(deleteToLineEnd, "forward") },
    {
      key: "ArrowLeft",
      run: Command.bind(moveByUnit, { dir: "left" }),
      shift: Command.bind(moveByUnit, { dir: "left", extend: true })
    },
    {
      key: "ArrowRight",
      run: Command.bind(moveByUnit, { dir: "right" }),
      shift: Command.bind(moveByUnit, { dir: "right", extend: true })
    },
    {
      key: "ArrowDown",
      run: Command.bind(moveByLine, { dir: "down" }),
      shift: Command.bind(moveByLine, { dir: "down", extend: true })
    },
    {
      key: "ArrowUp",
      run: Command.bind(moveByLine, { dir: "up" }),
      shift: Command.bind(moveByLine, { dir: "up", extend: true })
    },
    {
      key: "Ctrl-ArrowLeft",
      mac: "Alt-ArrowLeft",
      run: Command.bind(moveByWord, { dir: "left" }),
      shift: Command.bind(moveByWord, { dir: "left", extend: true })
    },
    {
      key: "Ctrl-ArrowRight",
      mac: "Alt-ArrowRight",
      run: Command.bind(moveByWord, { dir: "right" }),
      shift: Command.bind(moveByWord, { dir: "right", extend: true })
    },
    {
      mac: "Cmd-ArrowLeft",
      run: Command.bind(moveToLineSide, { dir: "left" }),
      shift: Command.bind(moveToLineSide, { dir: "left", extend: true })
    },
    {
      mac: "Cmd-ArrowRight",
      run: Command.bind(moveToLineSide, { dir: "right" }),
      shift: Command.bind(moveToLineSide, { dir: "right", extend: true })
    },
    {
      mac: "Cmd-ArrowUp",
      run: Command.bind(moveToDocSide, { side: "start" }),
      shift: Command.bind(moveToDocSide, { side: "start", extend: true })
    },
    {
      mac: "Cmd-ArrowDown",
      run: Command.bind(moveToDocSide, { side: "end" }),
      shift: Command.bind(moveToDocSide, { side: "end", extend: true })
    },
    {
      mac: "Ctrl-ArrowUp",
      run: Command.bind(moveByPage, { dir: "up" }),
      shift: Command.bind(moveByPage, { dir: "up", extend: true })
    },
    {
      mac: "Ctrl-ArrowDown",
      run: Command.bind(moveByPage, { dir: "down" }),
      shift: Command.bind(moveByPage, { dir: "down", extend: true })
    },
    {
      key: "PageUp",
      run: Command.bind(moveByPage, { dir: "up" }),
      shift: Command.bind(moveByPage, { dir: "up", extend: true })
    },
    {
      key: "PageDown",
      run: Command.bind(moveByPage, { dir: "down" }),
      shift: Command.bind(moveByPage, { dir: "down", extend: true })
    },
    {
      key: "Home",
      run: Command.bind(moveToLineSide, { dir: "backward" }),
      shift: Command.bind(moveToLineSide, { dir: "backward", extend: true })
    },
    {
      key: "End",
      run: Command.bind(moveToLineSide, { dir: "forward" }),
      shift: Command.bind(moveToLineSide, { dir: "forward", extend: true })
    },
    {
      key: "Mod-Home",
      run: Command.bind(moveToDocSide, { side: "start" }),
      shift: Command.bind(moveToDocSide, { side: "start", extend: true })
    },
    {
      key: "Mod-End",
      run: Command.bind(moveToDocSide, { side: "end" }),
      shift: Command.bind(moveToDocSide, { side: "end", extend: true })
    },
    { key: "Mod-a", run: selectAll },
    { key: "Mod-z", run: undo$1, description: phrases.ref("undo"), group: Group.History },
    { key: "Mod-y", mac: "Mod-Shift-z", run: redo$1, description: phrases.ref("redo"), group: Group.History },
    { linux: "Ctrl-Shift-z", run: redo$1, description: phrases.ref("redo"), group: Group.History },
    {
      mac: "Ctrl-b",
      run: Command.bind(moveByUnit, { dir: "backward" }),
      shift: Command.bind(moveByUnit, { dir: "backward", extend: true })
    },
    {
      mac: "Ctrl-f",
      run: Command.bind(moveByUnit, { dir: "forward" }),
      shift: Command.bind(moveByUnit, { dir: "forward", extend: true })
    },
    {
      mac: "Ctrl-p",
      run: Command.bind(moveByLine, { dir: "up" }),
      shift: Command.bind(moveByLine, { dir: "up", extend: true })
    },
    {
      mac: "Ctrl-n",
      run: Command.bind(moveByLine, { dir: "down" }),
      shift: Command.bind(moveByLine, { dir: "down", extend: true })
    },
    {
      mac: "Ctrl-a",
      run: Command.bind(moveToTextblockSide, { dir: "backward" }),
      shift: Command.bind(moveToTextblockSide, { dir: "backward", extend: true })
    },
    {
      mac: "Ctrl-e",
      run: Command.bind(moveToTextblockSide, { dir: "forward" }),
      shift: Command.bind(moveToTextblockSide, { dir: "forward", extend: true })
    },
    { mac: "Ctrl-d", run: Command.bind(deleteUnit, "forward") },
    { mac: "Ctrl-h", run: Command.bind(deleteUnit, "backward") },
    { mac: "Ctrl-k", run: killToLineEnd },
    { mac: "Ctrl-y", run: yankKilled },
    { mac: "Ctrl-Alt-h", run: Command.bind(deleteWord, "backward") },
    { mac: "Ctrl-o", run: insertLineBreak },
    { mac: "Ctrl-t", run: transposeChars },
    { mac: "Ctrl-v", run: Command.bind(moveByPage, { dir: "down" }) }
  ].map(KeyBinding2.of);
  return KeyBinding2;
})(KeyBinding);
const currentPlatform = /* @__PURE__ */ (() => browser.mac ? "mac" : browser.windows ? "win" : browser.linux ? "linux" : "key")();
function normalizeKeyName(name, platform) {
  const parts = name.split(/-(?!$)/);
  let result = parts[parts.length - 1];
  if (result == "Space")
    result = " ";
  else if (/^[A-Z]$/.test(result))
    result = result.toLowerCase();
  let alt, ctrl, shift, meta;
  for (let i = 0; i < parts.length - 1; ++i) {
    const mod = parts[i];
    if (mod == "Cmd" || mod == "Meta")
      meta = true;
    else if (mod == "Alt")
      alt = true;
    else if (mod == "Ctrl")
      ctrl = true;
    else if (mod == "Shift")
      shift = true;
    else if (mod == "Mod") {
      if (platform == "mac")
        meta = true;
      else
        ctrl = true;
    } else
      throw new Error("Unrecognized modifier name: " + mod);
  }
  if (alt)
    result = "Alt-" + result;
  if (ctrl)
    result = "Ctrl-" + result;
  if (meta)
    result = (platform == "mac" ? "Cmd-" : "Meta-") + result;
  if (shift)
    result = "Shift-" + result;
  return result;
}
function modifiers(name, event, platform) {
  if (event.altKey)
    name = "Alt-" + name;
  if (event.ctrlKey)
    name = "Ctrl-" + name;
  if (event.metaKey)
    name = (platform == "mac" ? "Cmd-" : "Meta-") + name;
  if (event.shiftKey)
    name = "Shift-" + name;
  return name;
}
class NormalizedBinding {
  flags;
  name;
  command;
  constructor(flags, name, command) {
    this.flags = flags;
    this.name = name;
    this.command = command;
  }
}
const keymapCache = /* @__PURE__ */ (() => /* @__PURE__ */ new WeakMap())();
function getKeymap(state) {
  let bindings = state.field(KeyBinding.keymap, false);
  let found = keymapCache.get(bindings);
  if (!found)
    keymapCache.set(bindings, found = buildKeymap(bindings, currentPlatform));
  return found;
}
const lookupCache = /* @__PURE__ */ (() => /* @__PURE__ */ new WeakMap())();
function getDescMap(state) {
  let bindings = state.field(KeyBinding.keymap, false);
  let map = lookupCache.get(bindings);
  if (!map) {
    lookupCache.set(bindings, map = /* @__PURE__ */ new Map());
    for (let binding of bindings) {
      let { description, shiftDescription } = binding.spec;
      if (description || shiftDescription) {
        let name = binding.spec[currentPlatform] || binding.spec.key;
        if (name && description)
          map.set(description, normalizeKeyName(name, currentPlatform));
        if (name && shiftDescription)
          map.set(shiftDescription, "Shift-" + normalizeKeyName(name, currentPlatform));
      }
    }
  }
  return map;
}
function bind(run) {
  return (wg2) => Command.dispatch(wg2, run);
}
function buildKeymap(bindings, platform) {
  let map = [];
  for (let { spec: b } of bindings) {
    let baseFlags = b.allowDefault ? 8 : 0;
    let key = b[platform] || b.key;
    if (b.char) {
      if (key)
        throw new Error("A key binding may not provide both a char and a key field");
      if (b.shift)
        throw new Error("Shift-modified bindings are not supported for char bindings");
      map.push(new NormalizedBinding(baseFlags | 1, b.char, bind(b.run)));
    }
    if (key)
      map.push(new NormalizedBinding(baseFlags | 2, normalizeKeyName(key, platform), bind(b.run)));
    if (key && b.shift)
      map.push(new NormalizedBinding(baseFlags | 2, normalizeKeyName("Shift-" + key, platform), bind(b.shift)));
    if (b.any)
      map.push(new NormalizedBinding(4, "", b.any));
  }
  return map;
}
function runHandlers(map, event, wg2) {
  let key = event.key, charCode = key.codePointAt(0);
  let altGr = event.getModifierState("AltGraph"), fromCode = charKeyCodes[event.keyCode];
  let isChar = codePointSize(charCode) == key.length;
  let char = isChar ? String.fromCodePoint(charCode) : null;
  let base = modifiers(key, event, currentPlatform);
  let fallback = isChar && !altGr && fromCode && fromCode != base ? modifiers(fromCode, event, currentPlatform) : null;
  let handled = false, didMatch = false, allowDefault = false;
  for (let binding of map) {
    let matched = binding.flags & 1 && (altGr || !event.ctrlKey && !event.metaKey) && binding.name == char || binding.flags & 2 && (binding.name == base || binding.name == fallback) || binding.flags & 4;
    if (matched) {
      didMatch = true;
      if (!handled && binding.command(wg2, event)) {
        handled = true;
      } else if (binding.flags & 8) {
        allowDefault = true;
      }
    }
  }
  if (didMatch && !allowDefault)
    event.preventDefault();
  return handled;
}
function codePointSize(code) {
  return code < 65536 ? 1 : 2;
}
function buildCharKeyCodes() {
  let result = {
    32: " ",
    59: ";",
    61: "=",
    106: "*",
    107: "+",
    108: ",",
    109: "-",
    110: ".",
    111: "/",
    173: "-",
    186: ";",
    187: "=",
    188: ",",
    189: "-",
    190: ".",
    191: "/",
    192: "`",
    219: "[",
    220: "\\",
    221: "]",
    222: "'"
  };
  for (var i = 0; i < 10; i++)
    result[48 + i] = String(i);
  for (var i = 1; i <= 24; i++)
    result[i + 111] = "F" + i;
  for (var i = 65; i <= 90; i++)
    result[i] = String.fromCharCode(i + 32);
  return result;
}
const charKeyCodes = /* @__PURE__ */ buildCharKeyCodes();
const eventHandler = /* @__PURE__ */ GardState.Facet.define({
  name: "eventHandler",
  combine: (handlers) => {
    let result = /* @__PURE__ */ Object.create(null);
    for (let { event, handler } of handlers)
      (result[event] || (result[event] = [])).push(handler);
    return result;
  }
});
const eventObserver = /* @__PURE__ */ GardState.Facet.define({
  name: "eventObserver",
  combine: (observers) => {
    let result = /* @__PURE__ */ Object.create(null);
    for (let { event, observer } of observers)
      (result[event] || (result[event] = [])).push(observer);
    return result;
  }
});
const compositionInputTypes = /* @__PURE__ */ (() => /* @__PURE__ */ new Set([
  "insertCompositionText",
  "deleteCompositionText",
  "insertFromComposition"
]))();
class InputState {
  wg;
  shiftKey = false;
  lastKeyCode = 0;
  lastKeyTime = 0;
  lastTouchTime = 0;
  lastTouchEvent = null;
  lastScrollTop = 0;
  lastScrollLeft = 0;
  lastFocus = 0;
  lastContextMenu = 0;
  scrollHandlers = [];
  handlers = /* @__PURE__ */ Object.create(null);
  composing = null;
  compositionEndedAt = 0;
  compositionPendingKey = false;
  wrappingComposition = null;
  mouseSelection = null;
  draggedContent = null;
  notifiedFocused;
  suppressEvents = false;
  pendingInputEvent = null;
  domDoc;
  _domMapping;
  domMappingIndex = 0;
  domChanges = null;
  constructor(wg2) {
    this.wg = wg2;
    this.handleEvent = this.handleEvent.bind(this);
    this.notifiedFocused = wg2.hasFocus;
    if (browser.safari)
      wg2.contentDOM.addEventListener("input", () => null);
    this.domDoc = wg2.state.doc;
    this._domMapping = ChangeSet.empty(this.domDoc.length);
  }
  handleEvent(event) {
    if (this.suppressEvents)
      return;
    if (!eventBelongsToEditor(this.wg, event) || this.ignoreDuringComposition(event))
      return;
    if (event.type == "keydown" && this.keydown(event))
      return;
    if (event.type == "keyup" && event.keyCode == 16)
      this.shiftKey = false;
    this.runHandlers(event.type, event);
  }
  runHandlers(type, event) {
    let handlers = this.handlers[type];
    if (handlers) {
      for (let observer of handlers.observers)
        observer(this.wg, event);
      for (let handler of handlers.handlers) {
        if (event.defaultPrevented)
          break;
        if (handler(this.wg, event)) {
          event.preventDefault();
          break;
        }
      }
    }
  }
  ensureHandlers(state) {
    let handlers = computeHandlers(state), prev = this.handlers, dom = this.wg.contentDOM;
    for (let type in handlers)
      if (type != "scroll") {
        let passive = !handlers[type].handlers.length;
        let exists = prev[type];
        if (exists && passive != !exists.handlers.length) {
          dom.removeEventListener(type, this.handleEvent);
          exists = null;
        }
        if (!exists)
          dom.addEventListener(type, this.handleEvent, { passive });
      }
    for (let type in prev)
      if (type != "scroll" && !handlers[type])
        dom.removeEventListener(type, this.handleEvent);
    this.handlers = handlers;
  }
  keydown(event) {
    this.lastKeyCode = event.keyCode;
    this.lastKeyTime = Date.now();
    this.shiftKey = event.keyCode == 16 || event.shiftKey;
    if (this.composing && event.isComposing === false)
      compositionEnd(this.wg);
    return false;
  }
  ignoreDuringComposition(event) {
    if (!/^key/.test(event.type))
      return false;
    if (this.composing && this.composing.changes)
      return true;
    if (browser.safari && !browser.ios && this.compositionPendingKey && Date.now() - this.compositionEndedAt < 100) {
      this.compositionPendingKey = false;
      return true;
    }
    return false;
  }
  startMouseSelection(mouseSelection) {
    if (this.mouseSelection)
      this.mouseSelection.disconnect();
    this.mouseSelection = mouseSelection;
  }
  update(update) {
    if (this.mouseSelection)
      this.mouseSelection.update(update);
    if (this.draggedContent && update.docChanged)
      this.draggedContent = this.draggedContent.map(update.changes, update.state);
    if (update.transactions.length)
      this.lastKeyCode = 0;
    this.domDoc = update.state.doc;
    this._domMapping = ChangeSet.empty(this.domDoc.length);
    this.domMappingIndex = 0;
    this.domChanges = null;
  }
  getDOMPos(node, offset) {
    if (!this.domChanges)
      return this.wg.docTile.posFromDOM(node, offset);
    if (isElt(node) && offset && isText(node.childNodes[offset - 1])) {
      node = node.childNodes[offset - 1];
      offset = node.nodeValue.length;
    }
    let inText = isText(node) && !this.wg.docTile.nearest(node)?.isPoint;
    let ref = this.wg.docTile.posFromDOM(node, inText ? 0 : offset);
    let dir = -1;
    let textBefore = node.parentNode && textNodeBefore(node.parentNode, domIndex(node));
    let prev = textBefore && Tile.get(textBefore);
    if (prev instanceof TextTile && prev.length < prev.dom.nodeValue.length)
      dir = 1;
    if (this.domChanges)
      ref = this.domChanges.mapPos(ref, dir);
    return ref + (inText ? offset : 0);
  }
  get domMapping() {
    let { pending } = this.wg.viewState;
    while (this.domMappingIndex < pending.length)
      this._domMapping = this._domMapping.compose(pending[this.domMappingIndex++].changes);
    return this._domMapping;
  }
  get unflushedSelection() {
    let { pending } = this.wg.viewState;
    return pending.some((tr) => tr.selection && !tr.isUserEvent("input"));
  }
  posAtDOM(node, offset, assoc = -1) {
    if (this.domMapping.empty && !this.domChanges)
      return this.wg.docTile.posFromDOM(node, offset);
    return this.domMapping.mapPos(this.getDOMPos(node, offset), assoc);
  }
  beforeInput(event, data) {
    if (this.composing && event.isComposing === false)
      compositionEnd(this.wg);
    let type = event.inputType, range;
    let { wg: wg2 } = this, sel = wg2.state.selection;
    if (data.domRange) {
      range = {
        from: this.domMapping.mapPos(data.domRange.from),
        to: this.domMapping.mapPos(data.domRange.to)
      };
      if (!this.domMapping.empty && type == "insertText" && !this.composing && range.from == range.to) {
        let fromMax = this.domMapping.mapPos(data.domRange.from, 1);
        if (range.from <= sel.from && fromMax >= sel.to)
          range = sel;
      }
    }
    let command = inputTypeCommands[type];
    if (isDeletionInputEvent(type) && range && (!command || range.from != range.to && !this.unflushedSelection && (sel.empty ? !isSingleChar(this.domDoc, data.domRange.from, data.domRange.to) || sel.head != (type == "deleteContentBackward" ? range.to : range.from) : sel.from != range.from || sel.to != range.to))) {
      if (!wg2.state.readOnly)
        wg2.dispatch({ changes: { from: range.from, to: range.to, fit: [] }, userEvent: "delete" });
    } else if (command) {
      Command.dispatch(wg2, command);
    } else if (type == "insertText") {
      let insert = event.data.replace(/\r\n?|\n/g, " ");
      let { from, to } = this.unflushedSelection ? wg2.state.selection : range;
      Command.dispatch(wg2, insertText, { from, to, insert, userEvent: "input.type" });
    } else if (type == "insertFromPaste") {
      let transfer = event.dataTransfer;
      if (!wg2.state.readOnly)
        doPaste(wg2, getHTML(transfer), getText(transfer), this.unflushedSelection ? wg2.state.selection : range, null, wg2.inputState.shiftKey);
    } else if (type == "insertReplacementText" || type == "insertFromYank") {
      let transfer = event.dataTransfer;
      let read = readClipboard(wg2.state, getHTML(transfer), getText(transfer), wg2.state.sel.head, true);
      let { from, to } = this.unflushedSelection ? wg2.state.selection : range;
      let sel2 = wg2.state.selection, touchesSel = from <= sel2.to && to >= sel2.from;
      if (read && !wg2.state.readOnly)
        wg2.dispatch({
          changes: { from, to, fit: read },
          selection: touchesSel ? (cx, changes) => {
            return GardSelection.near(cx, changes.mapPos(to, 1), -1);
          } : void 0,
          scrollIntoView: touchesSel,
          userEvent: "insert.replacementText"
        });
    } else if (compositionInputTypes.has(type)) {
      let compositionStart = true;
      if (wg2.inputState.composing) {
        compositionStart = !wg2.inputState.composing.changes;
        wg2.inputState.composing.changes++;
      }
      let sel2 = wg2.observer.selectionRange;
      if (!sel2.focusNode)
        return false;
      let userEvent = "input.type.compose" + (compositionStart ? ".start" : "");
      Command.dispatch(wg2, insertText, { from: range.from, to: range.to, insert: event.data || "", userEvent });
    } else if (type == "formatSetBlockTextDirection") {
      if (event.data == "ltr" || event.data == "rtl")
        Command.dispatch(wg2, setDirection, event.data);
    }
  }
  addDOMChange(change) {
    let { pending } = this.wg.viewState, { domDoc } = this;
    try {
      this.domDoc = change.apply(domDoc);
    } catch (e) {
      if (!(e instanceof ValidationError))
        throw e;
      this.wg.flush();
      return;
    }
    this.domChanges = this.domChanges ? this.domChanges.compose(change) : change;
    while (this.domMappingIndex < pending.length) {
      let next = pending[this.domMappingIndex];
      if (!next.docChanged) {
        this.domMappingIndex++;
      } else {
        let { a: mapping, b: expected } = ChangeSet.transform(domDoc, this._domMapping, change);
        if (next.changes.sections.length != expected.sections.length || next.changes.sections.some((v, i) => v != expected.sections[i]))
          break;
        this.domMappingIndex++;
        this._domMapping = mapping;
        return;
      }
    }
    this._domMapping = change.invert(domDoc).compose(this._domMapping);
  }
  findComposition(prev) {
    let { focusNode, focusOffset } = this.wg.observer.selectionRange;
    if (!focusNode)
      return null;
    let before = textNodeBefore(focusNode, focusOffset), after = textNodeAfter(focusNode, focusOffset);
    if (!before || !after || before == after) {
      return before || after;
    } else {
      let tileBefore = Tile.get(before), tileAfter = Tile.get(after);
      if (tileBefore instanceof TextTile && tileBefore.text != before.nodeValue)
        return before;
      if (tileAfter instanceof TextTile && tileAfter.text != after.nodeValue)
        return after;
      return !tileBefore ? before : !tileAfter ? after : prev == after ? after : before;
    }
  }
  getCompositionInfo(wg2) {
    let wrap = this.wrappingComposition;
    if (wrap) {
      let sel = wg2.state.selection.head;
      return {
        fromB: sel,
        toB: sel,
        text: "",
        target: null,
        wrapCursor: wrap
      };
    }
    let comp = this.composing;
    if (!comp || !(comp.target = this.findComposition(comp.target)))
      return null;
    let value = comp.target.nodeValue;
    let fromB = this.posAtDOM(comp.target, 0, 1), toB = fromB + value.length;
    if (toB > wg2.state.doc.length || wg2.state.doc.textContent({ from: fromB, to: toB }) != value)
      return null;
    let disrupted = false;
    this.domMapping.iterChanges((fA, tA, fB, tB) => {
      if (fB < toB && tB > fromB)
        disrupted = true;
    });
    return disrupted ? null : { fromB, toB, text: value, target: comp.target };
  }
  clearComposition() {
    let comp = this.composing;
    if (!comp)
      return false;
    this.composing = null;
    this.compositionPendingKey = true;
    this.compositionEndedAt = Date.now();
    if (!comp.target)
      return false;
    let pos = this.posAtDOM(comp.target, 0, 1);
    this.wg.observer.addDirtyRange(pos, pos + comp.target.nodeValue.length);
    return true;
  }
  abortComposition() {
    if (!this.composing || !this.wg.hasFocus)
      return;
    this.clearComposition();
    this.wg.win.setTimeout(() => {
      this.suppressEvents = true;
      try {
        getSelection(this.wg.root)?.collapse(document.body, 0);
        let dummy = this.wg.win.document.body.appendChild(document.createElement("input"));
        dummy.focus();
        dummy.remove();
        this.wg.focus();
      } finally {
        this.suppressEvents = false;
      }
    }, 0);
  }
  recordTouch(e) {
    this.lastTouchTime = Date.now();
    this.lastTouchEvent = e;
  }
  connect() {
    this.ensureHandlers(this.wg.state);
  }
  disconnect() {
    if (this.mouseSelection)
      this.mouseSelection.disconnect();
  }
}
function getHTML(data) {
  return data.getData("text/html");
}
function getText(data) {
  return data.getData("text/plain") || data.getData("Text") || data.getData("text/uri-list").replace(/\r?\n/g, " ");
}
function isSingleChar(doc2, from, to) {
  if (to > from + 10)
    return false;
  let after = doc2.resolve(from).nodeAfter;
  return !!after && after.is(Leaf.Text) && from + findClusterBreak(after.param, 0) == to;
}
function inlineContext(doc2, range) {
  let from = doc2.resolve(range.from), to = doc2.resolve(range.to);
  return from.parent.node.inlineContent && to.parent.start == from.parent.start;
}
function bindHandler(handler) {
  return (wg2, event) => {
    try {
      return handler(event, wg2);
    } catch (e) {
      logException(wg2.state, e);
    }
  };
}
function computeHandlers(state) {
  let result = /* @__PURE__ */ Object.create(null);
  function record(type) {
    return result[type] || (result[type] = { observers: [], handlers: [] });
  }
  let h = state.facet(eventHandler), o = state.facet(eventObserver);
  for (let type in h)
    for (let handler of h[type])
      record(type).handlers.push(bindHandler(handler));
  for (let type in o)
    for (let observer of o[type])
      record(type).observers.push(bindHandler(observer));
  for (let type in baseHandlers)
    record(type).handlers.push(baseHandlers[type]);
  for (let type in baseObservers)
    record(type).observers.push(baseObservers[type]);
  return result;
}
function doPaste(wg2, html, text, targetRange, event, plain) {
  let { from, to } = targetRange || wg2.state.selection;
  let slice = readClipboard(wg2.state, html, text, wg2.state.doc.resolve(from), plain);
  if (!targetRange) {
    if (!event) {
      event = new ClipboardEvent("paste", { clipboardData: new DataTransfer() });
      event.clipboardData.setData("text/html", html);
      event.clipboardData.setData("text/plain", text);
    }
    if (wg2.state.facet(pasteHandler).some((h) => h(wg2, event, slice || Slice.empty, html, text)))
      return;
  }
  if (slice) {
    wg2.dispatch({
      changes: { from, to, fit: slice },
      selection: targetRange ? void 0 : (cx, changes) => {
        let end = -1;
        changes.iterChangedRanges((fromA, toA, fromB, toB) => {
          if (end < 0)
            end = toB;
        });
        return end < 0 ? null : GardSelection.near(cx, end, -1);
      },
      userEvent: "input.paste",
      scrollIntoView: !targetRange
    });
  }
}
const dragScrollMargin = 6;
const mouseSelectionStyle = /* @__PURE__ */ GardState.Facet.define({ name: "mouseSelectionStyle" });
function dragScrollSpeed(dist2) {
  return Math.max(0, dist2) * 0.7 + 8;
}
function dist(a, b) {
  return Math.max(Math.abs(a.clientX - b.clientX), Math.abs(a.clientY - b.clientY));
}
class MouseSelection {
  wg;
  startEvent;
  style;
  mustSelect;
  dragging;
  extend;
  lastEvent;
  scrollParents;
  scrollSpeed = { x: 0, y: 0 };
  scrolling = -1;
  constructor(wg2, startEvent, style, mustSelect) {
    this.wg = wg2;
    this.startEvent = startEvent;
    this.style = style;
    this.mustSelect = mustSelect;
    this.lastEvent = startEvent;
    this.scrollParents = scrollableParents(wg2.contentDOM);
    let doc2 = wg2.contentDOM.ownerDocument;
    doc2.addEventListener("mousemove", this.move = this.move.bind(this));
    doc2.addEventListener("mouseup", this.up = this.up.bind(this));
    this.extend = startEvent.shiftKey;
    this.dragging = isInPrimarySelection(wg2, startEvent) && startEvent.detail == 1 ? null : false;
  }
  start(event) {
    if (this.dragging === false)
      this.select(event);
  }
  move(event) {
    if (event.buttons == 0)
      return this.disconnect();
    if (this.dragging || this.dragging == null && dist(this.startEvent, event) < 10)
      return;
    this.select(this.lastEvent = event);
    let sx = 0, sy = 0;
    let left = 0, top2 = 0, right = this.wg.win.innerWidth, bottom = this.wg.win.innerHeight;
    if (this.scrollParents.x)
      ({ left, right } = this.scrollParents.x.getBoundingClientRect());
    if (this.scrollParents.y)
      ({ top: top2, bottom } = this.scrollParents.y.getBoundingClientRect());
    let margins = this.wg.getScrollMargins();
    if (event.clientX - margins.left <= left + dragScrollMargin)
      sx = -dragScrollSpeed(left - event.clientX);
    else if (event.clientX + margins.right >= right - dragScrollMargin)
      sx = dragScrollSpeed(event.clientX - right);
    if (event.clientY - margins.top <= top2 + dragScrollMargin)
      sy = -dragScrollSpeed(top2 - event.clientY);
    else if (event.clientY + margins.bottom >= bottom - dragScrollMargin)
      sy = dragScrollSpeed(event.clientY - bottom);
    this.setScrollSpeed(sx, sy);
  }
  up(event) {
    if (this.dragging == null)
      this.select(this.lastEvent);
    if (!this.dragging)
      event.preventDefault();
    this.disconnect();
  }
  disconnect() {
    this.setScrollSpeed(0, 0);
    let doc2 = this.wg.dom.ownerDocument;
    doc2.removeEventListener("mousemove", this.move);
    doc2.removeEventListener("mouseup", this.up);
    this.wg.inputState.mouseSelection = this.wg.inputState.draggedContent = null;
  }
  setScrollSpeed(sx, sy) {
    this.scrollSpeed = { x: sx, y: sy };
    if (sx || sy) {
      if (this.scrolling < 0)
        this.scrolling = setInterval(() => this.scroll(), 50);
    } else if (this.scrolling > -1) {
      clearInterval(this.scrolling);
      this.scrolling = -1;
    }
  }
  scroll() {
    let { x, y } = this.scrollSpeed;
    if (x && this.scrollParents.x) {
      this.scrollParents.x.scrollLeft += x;
      x = 0;
    }
    if (y && this.scrollParents.y) {
      this.scrollParents.y.scrollTop += y;
      y = 0;
    }
    if (x || y)
      this.wg.win.scrollBy(x, y);
    if (this.dragging === false)
      this.select(this.lastEvent);
  }
  select(event) {
    let { wg: wg2 } = this, selection = this.style.get(event, this.extend);
    if (this.mustSelect || !selection.eqPos(wg2.state.selection))
      this.wg.dispatch({
        selection,
        userEvent: "select.pointer"
      });
    this.mustSelect = false;
  }
  update(update) {
    if (update.transactions.some((tr) => tr.isUserEvent("input.type")))
      this.disconnect();
    else if (this.style.update(update))
      setTimeout(() => this.select(this.lastEvent), 20);
  }
}
const dragBehavior = /* @__PURE__ */ GardState.Facet.define({ name: "dragBehavior" });
function dragMovesSelection(wg2, event) {
  let facet = wg2.state.facet(dragBehavior);
  return facet.length ? facet[0](event) : browser.mac ? !event.altKey : !event.ctrlKey;
}
function isInPrimarySelection(wg2, event) {
  let { selection } = wg2.state;
  if (selection.empty)
    return false;
  let sel = getSelection(wg2.root);
  if (!sel || sel.rangeCount == 0)
    return true;
  let rects = sel.getRangeAt(0).getClientRects();
  for (let i = 0; i < rects.length; i++) {
    let rect = rects[i];
    if (rect.left <= event.clientX && rect.right >= event.clientX && rect.top <= event.clientY && rect.bottom >= event.clientY)
      return true;
  }
  return false;
}
const focusEvents = /* @__PURE__ */ (() => /* @__PURE__ */ new Set(["input", "beforeinput", "keydown", "keyup", "keypress", "copy", "cut", "paste"]))();
function eventBelongsToEditor(wg2, event) {
  if (event.defaultPrevented)
    return false;
  if (!event.bubbles)
    return true;
  let active = wg2.root.activeElement;
  for (let node = event.target, tile; node != wg2.contentDOM; node = node.parentNode)
    if (!node || node.nodeType == 11 || (tile = Tile.get(node)) && tile.ignoreEvent(event) || node == active && focusEvents.has(event.type))
      return false;
  return true;
}
function queryPos(wg2, event) {
  return wg2.posAtCoords({ x: event.clientX, y: event.clientY });
}
function basicMouseSelection(wg2, event) {
  let start = queryPos(wg2, event), type = event.detail;
  let startSel = wg2.state.selection;
  return {
    update(update) {
      if (update.docChanged) {
        start = start.map(update.changes);
        startSel = startSel.map(update.changes, update.state);
      }
    },
    get(event2, extend) {
      let cur = queryPos(wg2, event2), range = rangeForClick(wg2, cur, type), { from, to } = range;
      if (extend) {
        let startAnchor = !(startSel instanceof GardSelection.Text) || startSel.directional ? startSel.anchor : from < startSel.from ? startSel.to : startSel.from;
        if (from < startSel.anchor)
          return GardSelection.range(startAnchor, from, from < to ? 1 : cur.side);
        else
          return GardSelection.range(startAnchor, to, from < to ? -1 : cur.side);
      }
      let { anchor, head } = range;
      if (start.pos != cur.pos) {
        let startRange = rangeForClick(wg2, start, type);
        let from2 = Math.min(range.from, startRange.from), to2 = Math.max(range.to, startRange.to);
        if (startRange.from < range.from) {
          anchor = from2;
          head = to2;
        } else {
          anchor = to2;
          head = from2;
        }
      }
      return anchor == range.anchor && head == range.head ? range : GardSelection.range(anchor, head, head == cur.pos ? cur.side : void 0);
    }
  };
}
const dropHandler = /* @__PURE__ */ GardState.Facet.define({ name: "dropHandler" });
const pasteHandler = /* @__PURE__ */ GardState.Facet.define({ name: "pasteHandler" });
function copy(wg2, event) {
  let { state } = wg2;
  if (!state.selection.empty && event.clipboardData) {
    let slice = state.selection.toSlice(state.doc);
    writeClipboard(state, slice, event.clipboardData);
    if (event.type == "cut" && !state.readOnly)
      wg2.dispatch({
        changes: state.selection.replaceWith([]),
        selection: (cx, changes) => GardSelection.near(cx, changes.mapPos(state.selection.from, -1)),
        scrollIntoView: true,
        userEvent: "delete.cut"
      });
  }
  return true;
}
const isFocusChange = /* @__PURE__ */ Transaction.Annotation.define("focusChange");
function updateForFocusChange(wg2) {
  setTimeout(() => {
    let focus = wg2.hasFocus;
    if (focus != wg2.inputState.notifiedFocused) {
      wg2.inputState.notifiedFocused = focus;
      wg2.dispatch({ annotations: isFocusChange.of(focus) });
    }
  }, 10);
}
function compositionEnd(wg2) {
  if (wg2.inputState.composing && wg2.inputState.clearComposition())
    wg2.flush();
}
function compositionUpdate(wg2, event) {
  if (!wg2.inputState.composing) {
    if (!wg2.state.sel.from.parent.type.inlineContent || !wg2.state.selection.empty) {
      let fix = createTextblock(wg2.state) || deleteSelection(wg2.state);
      if (fix) {
        let tr = wg2.state.update(fix);
        if (wg2.state.selection instanceof GardSelection.Text && wg2.state.selection.marks)
          tr = wg2.state.update({ ...fix, selection: {
            anchor: tr.newSelection.anchor,
            marks: wg2.state.selection.marks
          } });
        wg2.dispatch(tr);
        wg2.flush();
      }
    }
    wg2.inputState.composing = { changes: 0, target: null };
    let wrap = null;
    if (!event.data) {
      let sel = wg2.state.selection, rSel = wg2.state.sel;
      if (sel.empty && (sel instanceof GardSelection.Text && sel.marks || !rSel.head.inText && rSel.head.index) && !eqArray(rSel.head.nodeBefore?.tag.marks, rSel.activeMarks) || sel.empty && inlineBoundNear(wg2.state.sel.head) || !inEditableDOM(wg2, wg2.observer.selectionRange.focusNode))
        wrap = rSel.activeMarks;
    }
    if (wrap)
      try {
        wg2.inputState.wrappingComposition = wrap;
        wg2.flush();
      } finally {
        wg2.inputState.wrappingComposition = null;
      }
  }
}
function inlineBoundNear(pos) {
  let { parent, index, inText } = pos;
  if (inText || !parent.node.inlineContent)
    return false;
  return (index ? parent.node.content[index - 1].isPlot : parent.node.isInline) || (index < parent.content.length ? parent.content[index].isPlot : parent.node.isInline);
}
function inEditableDOM(wg2, node) {
  if (!node)
    return false;
  let tile = wg2.docTile.nearest(node);
  return tile ? !(tile.isPoint || tile instanceof WidgetTile) : false;
}
function isDeletionInputEvent(type) {
  return /^delete(Content|Word|ByComposition)/.test(type);
}
const inputTypeCommands = /* @__PURE__ */ (() => ({
  historyUndo: undo$1,
  historyRedo: redo$1,
  insertLineBreak,
  insertParagraph: enter,
  deleteContentBackward: Command.bind(deleteUnit, "backward"),
  deleteContentForward: Command.bind(deleteUnit, "forward"),
  deleteWordBackward: Command.bind(deleteWord, "backward"),
  deleteWordForward: Command.bind(deleteWord, "forward"),
  deleteSoftLineBackward: Command.bind(deleteToLineEnd, "backward"),
  deleteSoftLineForward: Command.bind(deleteToLineEnd, "forward"),
  deleteHardLineBackward: Command.bind(deleteToLineEnd, "backward"),
  deleteHardLineForward: Command.bind(deleteToLineEnd, "forward"),
  deleteContent: (wg2) => {
    let tr = deleteSelection(wg2.state);
    if (tr)
      wg2.dispatch(tr);
    return !!tr;
  },
  insertTranspose: transposeChars,
  deleteEntireSoftLine: deleteLine,
  formatBold: toggleStrong,
  formatItalic: toggleEmphasis,
  formatUnderline: toggleUnderline,
  formatJustifyCenter: Command.bind(setAlignment, "center"),
  formatJustifyLeft: Command.bind(setAlignment, "left"),
  formatJustifyRight: Command.bind(setAlignment, "right")
}))();
const baseHandlers = {
  keydown(wg2, event) {
    if ((browser.ios || browser.android) && (event.key == "Backspace" || event.key == "Enter"))
      return false;
    return KeyBinding.handle(wg2, event);
  },
  mousedown(wg2, event) {
    wg2.inputState.shiftKey = event.shiftKey;
    if (wg2.inputState.lastTouchTime > Date.now() - 500 || !wg2.focusable)
      return false;
    let style = null;
    for (let makeStyle of wg2.state.facet(mouseSelectionStyle)) {
      style = makeStyle(wg2, event);
      if (style)
        break;
    }
    if (!style && event.button == 0)
      style = basicMouseSelection(wg2, event);
    if (style) {
      let mustFocus = !wg2.hasFocus;
      wg2.inputState.startMouseSelection(new MouseSelection(wg2, event, style, mustFocus));
      if (mustFocus)
        wg2.observer.ignore(() => {
          wg2.contentDOM.focus({ preventScroll: true });
          let active = wg2.root.activeElement;
          if (active && !active.contains(wg2.contentDOM))
            active.blur();
        });
      let mouseSel = wg2.inputState.mouseSelection;
      if (mouseSel) {
        mouseSel.start(event);
        return mouseSel.dragging === false;
      }
    }
    return false;
  },
  dragstart(wg2, event) {
    let { selection } = wg2.state;
    let { inputState } = wg2;
    if (inputState.mouseSelection)
      inputState.mouseSelection.dragging = true;
    inputState.draggedContent = selection;
    if (event.dataTransfer) {
      let slice = wg2.state.selection.toSlice(wg2.state.doc);
      writeClipboard(wg2.state, slice, event.dataTransfer);
      event.dataTransfer.effectAllowed = "copyMove";
    }
    return false;
  },
  dragend(wg2) {
    wg2.inputState.draggedContent = null;
    return false;
  },
  copy,
  cut: copy,
  paste(wg2, event) {
    let data = event.clipboardData;
    if (!data || wg2.state.readOnly)
      return false;
    doPaste(wg2, getHTML(data), getText(data), null, event, wg2.inputState.shiftKey);
    return true;
  },
  drop(wg2, event) {
    let data = event.dataTransfer;
    if (!data || wg2.state.readOnly)
      return true;
    let slice = readClipboard(wg2.state, getHTML(data), getText(data), wg2.state.sel.head, false);
    if (!slice)
      return false;
    let dropPos = wg2.posAtCoords({ x: event.clientX, y: event.clientY }).pos;
    let { draggedContent } = wg2.inputState;
    let del = draggedContent && dragMovesSelection(wg2, event) ? { from: draggedContent.from, to: draggedContent.to, fit: [] } : null;
    if (wg2.state.facet(dropHandler).some((f) => f(wg2, event, dropPos, del, slice)))
      return true;
    let ins = { from: dropPos, fit: slice };
    let changes = ChangeSet.create(wg2.state.doc, del ? { merge: [del, ins] } : ins);
    wg2.focus();
    wg2.dispatch({
      changes,
      selection: GardSelection.undirectionalRange(changes.mapPos(dropPos, -1), changes.mapPos(dropPos, 1)),
      userEvent: del ? "move.drop" : "input.drop"
    });
    wg2.inputState.draggedContent = null;
    return true;
  },
  beforeinput(wg2, event) {
    let type = event.inputType;
    if (browser.safari && type == "insertText" && wg2.inputState.composing)
      compositionEnd(wg2);
    if (compositionInputTypes.has(type) && !wg2.inputState.composing)
      wg2.inputState.composing = { changes: 0, target: null };
    let data = {
      inputType: type,
      data: event.data,
      domRange: null
    };
    let ranges2 = event.getTargetRanges(), editable = true;
    if (ranges2.length) {
      let r = ranges2[0], empty = r.collapsed;
      let from = wg2.inputState.getDOMPos(r.startContainer, r.startOffset);
      data.domRange = { from, to: empty ? from : wg2.inputState.getDOMPos(r.endContainer, r.endOffset), range: r };
      editable = inEditableDOM(wg2, r.startContainer) && (empty || inEditableDOM(wg2, r.endContainer));
    }
    wg2.inputState.beforeInput(event, wg2.inputState.pendingInputEvent = data);
    wg2.scheduleFlush();
    let allow = compositionInputTypes.has(type) || editable && (type == "insertText" || isDeletionInputEvent(type) && data.domRange && inlineContext(wg2.inputState.domDoc, data.domRange));
    return !allow;
  },
  input(wg2, event) {
    let pending = wg2.inputState.pendingInputEvent;
    if (!pending || pending.inputType != event.inputType || !pending.domRange)
      return false;
    wg2.inputState.pendingInputEvent = null;
    let change;
    if (compositionInputTypes.has(event.inputType) || event.inputType == "insertText") {
      let text = pending.data || "";
      change = { from: pending.domRange.from, to: pending.domRange.to, insert: text ? [Leaf.text(text)] : void 0 };
    } else if (isDeletionInputEvent(event.inputType)) {
      change = { from: pending.domRange.from, to: pending.domRange.to };
    } else {
      return false;
    }
    wg2.inputState.addDOMChange(ChangeSet.create(wg2.inputState.domDoc, change));
    return false;
  }
};
const baseObservers = {
  scroll(wg2) {
    wg2.inputState.lastScrollTop = wg2.scrollDOM.scrollTop;
    wg2.inputState.lastScrollLeft = wg2.scrollDOM.scrollLeft;
  },
  touchstart(wg2, e) {
    wg2.inputState.recordTouch(e);
  },
  touchmove(wg2, e) {
    wg2.inputState.recordTouch(e);
  },
  focus(wg2) {
    if (!wg2.scrollDOM.scrollTop && (wg2.inputState.lastScrollTop || wg2.inputState.lastScrollLeft)) {
      wg2.scrollDOM.scrollTop = wg2.inputState.lastScrollTop;
      wg2.scrollDOM.scrollLeft = wg2.inputState.lastScrollLeft;
    }
    wg2.inputState.lastFocus = Date.now();
    updateForFocusChange(wg2);
  },
  blur(wg2) {
    updateForFocusChange(wg2);
  },
  compositionstart: compositionUpdate,
  compositionupdate: compositionUpdate,
  compositionend(wg2) {
    compositionEnd(wg2);
  },
  contextmenu(wg2) {
    wg2.inputState.lastContextMenu = Date.now();
  }
};
const scrollIntoView = /* @__PURE__ */ Transaction.Effect.define({
  name: "scrollIntoView",
  map: (t, ch) => t.map(ch)
});
const selectionScrollSpec = {
  x: "nearest",
  y: "nearest",
  xMargin: 5,
  yMargin: 5
};
class ScrollTarget {
  from;
  to;
  assoc;
  spec;
  constructor(from, to, assoc, spec) {
    this.from = from;
    this.to = to;
    this.assoc = assoc;
    this.spec = spec;
  }
  map(changes) {
    if (changes.empty)
      return this;
    let from, to;
    if (this.from == this.to) {
      from = to = changes.mapPos(this.from, this.assoc);
    } else {
      from = changes.mapPos(this.from, 1);
      to = Math.max(from, changes.mapPos(this.to, -1));
    }
    return new ScrollTarget(from, to, this.assoc, this.spec);
  }
  clip(state) {
    let len = state.doc.length;
    return this.to <= len ? this : new ScrollTarget(Math.min(len, this.from), Math.min(len, this.to), this.assoc, this.spec);
  }
}
class ViewState {
  state;
  initialized = false;
  contentDOMWidth = 0;
  contentDOMHeight = 0;
  editorHeight = 0;
  editorOffset = 0;
  editorWidth = 0;
  scrollTarget = null;
  styleLTR = true;
  flushedState;
  pending = [];
  constructor(state) {
    this.state = state;
    this.flushedState = state;
  }
  update(tr) {
    if (this.scrollTarget)
      this.scrollTarget = this.scrollTarget.map(tr.changes);
    if (tr.scrollIntoView) {
      let { selection: sel } = tr.state;
      this.scrollTarget = new ScrollTarget(sel.head, sel.head, sel.headSide, selectionScrollSpec);
    }
    for (let e of tr.effects)
      if (e.is(scrollIntoView))
        this.scrollTarget = e.value.clip(this.state);
    if (tr.startState != this.state)
      throw new Error("Mismatched transaction");
    this.pending = this.pending.concat(tr);
    this.state = tr.state;
  }
  flush() {
    this.flushedState = this.state;
    this.pending = [];
  }
  measure(wg2) {
    let dom = wg2.contentDOM, style = window.getComputedStyle(dom);
    this.styleLTR = style.direction == "ltr";
    let result = 0;
    let domRect = dom.getBoundingClientRect();
    if (Math.abs(this.contentDOMHeight - domRect.height) > 0.5) {
      result |= 2;
      this.contentDOMHeight = domRect.height;
    }
    if (this.editorWidth != wg2.scrollDOM.clientWidth) {
      this.editorWidth = wg2.scrollDOM.clientWidth;
      result |= 2;
    }
    let contentWidth = domRect.width;
    if (Math.abs(this.contentDOMWidth - contentWidth) > 0.5 || this.editorHeight != wg2.scrollDOM.clientHeight || this.editorOffset != wg2.scrollDOM.offsetTop) {
      this.contentDOMWidth = domRect.width;
      this.editorHeight = wg2.scrollDOM.clientHeight;
      this.editorOffset = wg2.scrollDOM.offsetTop;
      result |= 2;
    }
    return result;
  }
  initialMeasure(wg2) {
    this.initialized = true;
    let domRect = wg2.contentDOM.getBoundingClientRect();
    this.contentDOMWidth = domRect.width;
    this.contentDOMHeight = domRect.height;
    this.editorHeight = wg2.scrollDOM.clientHeight;
    this.editorWidth = wg2.scrollDOM.clientWidth;
  }
}
const cursorBlinkRate = /* @__PURE__ */ GardState.Facet.define({
  name: "cursorBlinkRate",
  combine: (inputs) => inputs.length ? Math.min(...inputs) : 1200
});
class CursorStyle {
  height;
  align;
  color;
  bold;
  italic;
  constructor(height, align, color, bold, italic) {
    this.height = height;
    this.align = align;
    this.color = color;
    this.bold = bold;
    this.italic = italic;
  }
  static read(node, height, readAlign = true) {
    let win = node.ownerDocument.defaultView || window;
    let elt = isElt(node) ? node : node.parentNode;
    let style = win.getComputedStyle(elt);
    return new CursorStyle(height, readAlign ? style.verticalAlign : "", style.color, +style.fontWeight > 400, style.fontStyle == "italic");
  }
  eq(other) {
    return other && this.height == other.height && this.align == other.align && this.color == other.color && this.bold == other.bold && this.italic == other.italic;
  }
}
class CursorLayer {
  layer;
  info = null;
  cached = null;
  constructor(wg2) {
    this.layer = wg2.scrollDOM.appendChild(document.createElement("wg-cursor-layer"));
    this.positionCursor = this.positionCursor.bind(this);
    wg2.scheduleDOMRead(this.positionCursor);
    setBlinkRate(wg2.state, this.layer);
  }
  update(update) {
    if (update.transactions.some((tr) => tr.selection))
      this.layer.style.animationName = this.layer.style.animationName == "wg-blink" ? "wg-blink2" : "wg-blink";
    if (update.state.facet(cursorBlinkRate) != update.startState.facet(cursorBlinkRate))
      setBlinkRate(update.state, this.layer);
    if ((update.docChanged || update.selectionSet || update.geometryChanged) && (update.startState.selection.isCursor || update.state.selection.isCursor))
      update.editor.scheduleDOMRead(this.positionCursor);
  }
  docUpdate(wg2) {
    wg2.scheduleDOMRead(this.positionCursor);
  }
  remove() {
    this.layer.remove();
  }
  positionCursor(wg2) {
    getCursorInfo(wg2, this, (info) => {
      let cur = this.info;
      if (!info ? cur : !cur || cur.left != info.left || cur.top != info.top || cur.size != info.size || (cur.style ? !cur.style.eq(info.style) : info.style)) {
        this.info = info;
        let scale = getScale(wg2.scrollDOM, wg2.scrollDOM.getBoundingClientRect());
        wg2.scheduleDOMWrite(() => {
          let cursor = this.layer.firstChild;
          if (!info) {
            if (cursor)
              cursor.remove();
          } else {
            if (!cursor)
              cursor = this.layer.appendChild(document.createElement("wg-cursor"));
            cursor.className = "wg-cursor-" + (info.horiz ? "h" : "v");
            cursor.style.top = info.top / scale.scaleY + "px";
            cursor.style.left = info.left / scale.scaleX + "px";
            cursor.style.width = info.horiz ? info.size / scale.scaleX + "px" : "";
            cursor.style.height = info.horiz ? "" : info.size / scale.scaleY + "px";
            cursor.style.borderLeftColor = info.style ? info.style.color : "";
            cursor.classList.toggle("wg-cursor-bold", info.style?.bold ?? false);
            cursor.classList.toggle("wg-cursor-italic", info.style?.italic ?? false);
          }
        });
      }
    });
  }
}
function alignOffset(align, height) {
  if (align == "super")
    return height * 0.36;
  if (align == "sub")
    return height * -0.17;
  if (align.endsWith("px"))
    return +align.slice(0, align.length - 2);
  if (align.endsWith("%"))
    return height * +align.slice(0, align.length - 1) * 100;
  return 0;
}
function vertOverlap(a, b) {
  let margin = a.height / 3;
  return a.top < b.bottom - margin && a.bottom > b.top + margin;
}
const VertWidth = 30, VertGap = 5;
function getCursorInfo(wg2, plugin, cont) {
  let { state } = wg2;
  if (!state.selection.isCursor)
    return cont(null);
  let { head, headSide } = state.selection, { sel } = wg2.state;
  let { ref, rect } = coordsAtPos(wg2, head, headSide);
  let doc2 = wg2.contentDOM.getBoundingClientRect();
  if (!sel.head.parent.node.inlineContent) {
    let width = Math.min(VertWidth, rect.width), top2 = rect.top;
    let other = wg2.coordsAtPos(head, headSide > 0 ? -1 : 1);
    if (other.top == other.bottom && other.top != top2) {
      let move = Math.min(VertGap, Math.abs(other.top - top2) / 2);
      top2 = top2 + move * (other.top < top2 ? -1 : 1);
    }
    return cont({
      left: (wg2.state.textLTR ? rect.left : rect.right - width) - doc2.left,
      top: top2 - doc2.top,
      size: width,
      horiz: true,
      style: null
    });
  }
  let finish = (style, vertRect) => {
    if (style && style.height != null && (!plugin.cached || plugin.cached.style != style))
      plugin.cached = { style, marks, parent: sel.head.parent.tag };
    let height = style.height ?? rect.height;
    let bot = rect.bottom;
    if (vertRect && vertOverlap(vertRect, rect)) {
      bot = vertRect.bottom;
    } else if (style.height != null) {
      let win = ref.dom.ownerDocument.defaultView || window;
      let refAlign = win.getComputedStyle(isElt(ref.dom) ? ref.dom : ref.dom.parentNode).verticalAlign;
      if (refAlign != style.align) {
        bot += alignOffset(refAlign, rect.height) - alignOffset(style.align, style.height);
      }
    }
    cont({
      left: rect.left - doc2.left,
      top: bot - height - doc2.top,
      size: height,
      horiz: false,
      style
    });
  };
  let marks = sel.activeMarks;
  if (ref instanceof TextTile) {
    let node = ref.posBefore < head ? state.sel.head.nodeBefore : state.sel.head.nodeAfter;
    if (node && node.isText && Mark.sameSet(node.marks, marks))
      return finish(CursorStyle.read(ref.dom, rect.height), rect);
  }
  let pos = sel.head.parent.start, foundRect, foundNode;
  scan: for (let sibling of sel.head.parent.content) {
    if (sibling.isText && Mark.sameSet(sibling.marks, marks)) {
      let { tile } = wg2.docTile.resolve(pos, 1);
      if (tile instanceof TextTile) {
        let rects = textRange(tile.dom, 0, tile.length).getClientRects();
        for (let i = 0; i < rects.length; i++) {
          foundRect = rects[i];
          foundNode = tile.dom;
          if (vertOverlap(foundRect, rect))
            break scan;
        }
      }
    }
    pos += sibling.length;
  }
  if (foundNode)
    return finish(CursorStyle.read(foundNode, foundRect.height), foundRect);
  if (!marks.length) {
    let parent = wg2.docTile.resolve(pos, -1);
    return finish(CursorStyle.read(parent.dom, null, false));
  }
  if (plugin.cached && Mark.sameSet(plugin.cached.marks, marks) && plugin.cached.parent.eq(sel.head.parent.tag))
    return finish(plugin.cached.style);
  let target = sel.head.parent.node.isDoc ? wg2.contentDOM : wg2.nodeDOM(sel.head.parent.before);
  wg2.scheduleDOMWrite(() => {
    let temp = renderMarks(wg2.state, marks, "M");
    temp.style.position = "absolute";
    wg2.observer.ignore(() => target.insertBefore(temp, target.firstChild));
    wg2.scheduleDOMRead(() => {
      wg2.scheduleDOMWrite(() => wg2.observer.ignore(() => temp.remove()));
      let inner = temp;
      while (inner.firstChild)
        inner = inner.firstChild;
      let r = textRange(inner, 0, 1).getClientRects()[0];
      finish(CursorStyle.read(inner, r.height), r);
    });
  });
}
function setBlinkRate(state, dom) {
  dom.style.animationDuration = state.facet(cursorBlinkRate) + "ms";
}
const dirCompartment = /* @__PURE__ */ GardState.Compartment.define("direction");
class Wordgard {
  static create(spec) {
    return new Wordgard(spec);
  }
  get state() {
    return this.viewState.state;
  }
  get flushedState() {
    return this.viewState.flushedState;
  }
  get composing() {
    return !!this.inputState.composing;
  }
  get compositionStarted() {
    return this.inputState.composing && this.inputState.composing.changes > 0;
  }
  get editable() {
    return this.state.facet(Wordgard.editable);
  }
  get focusable() {
    return this.editable || this.contentDOM.tabIndex > -1;
  }
  root = document;
  get win() {
    return this.dom.ownerDocument.defaultView || window;
  }
  dom;
  scrollDOM;
  contentDOM;
  announceDOM;
  id = "wordgard-" + Math.floor(Math.random() * 16777215).toString(16);
  inputState;
  viewState;
  docTile;
  plugins = [];
  pluginMap = /* @__PURE__ */ new Map();
  editorAttrs = Attributes.none;
  contentAttrs = Attributes.none;
  styleModules;
  connected = false;
  flushing = 0;
  willFlush = false;
  flushFunc;
  lastFlush = Date.now();
  autoColorScheme = "light";
  observer;
  domReaders = [];
  domWriters = [];
  pendingTransactionListeners = /* @__PURE__ */ new Map();
  constructor(spec) {
    this.flushFunc = () => {
      if (this.willFlush)
        this.flush();
    };
    this.dispatch = this.dispatch.bind(this);
    this.dom = createWrapElement(this);
    this.contentDOM = document.createElement("wg-content");
    this.scrollDOM = document.createElement("wg-scroller");
    this.scrollDOM.tabIndex = -1;
    this.scrollDOM.appendChild(this.contentDOM);
    this.announceDOM = document.createElement("wg-announced");
    this.announceDOM.setAttribute("aria-live", "polite");
    this.dom.appendChild(this.announceDOM);
    this.dom.appendChild(this.scrollDOM);
    this.viewState = new ViewState(spec.state || GardState.create(spec));
    if (spec.scrollTo && spec.scrollTo.is(scrollIntoView))
      this.viewState.scrollTarget = spec.scrollTo.value.clip(this.viewState.state);
    this.plugins = [cursorPlugin, ...this.state.facet(editorPlugin)].map((spec2) => new PluginInstance(spec2));
    for (let plugin of this.plugins)
      plugin.update(this);
    this.inputState = new InputState(this);
    this.docTile = DocTile.create(this.state, this.contentDOM, this);
    this.updateAttrs();
    this.observer = new DOMObserver(this);
    if (spec.parent)
      spec.parent.appendChild(this.dom);
  }
  setConnected(value) {
    if (value == this.connected)
      return;
    this.connected = value;
    if (value) {
      this.root = getRoot(this.dom.parentNode) || document;
      this.mountStyles();
      this.inputState.connect();
      if (!this.viewState.initialized)
        this.viewState.initialMeasure(this);
      for (let plugin of this.plugins)
        plugin.connect(this);
      this.observer.connect();
      if (this.viewState.pending.length || this.domReaders.length || this.domWriters.length)
        this.scheduleFlush();
      this.docTile.connect();
    } else {
      this.root = document;
      this.observer.disconnect();
      for (let plugin of this.plugins)
        plugin.disconnect(this);
      this.inputState.disconnect();
      this.docTile.disconnect();
      clearScratchRange();
    }
  }
  dispatch(tr) {
    if (this.flushing != 0)
      throw new Error("Cannot dispatch new updates during the editor flush phase");
    if (!(tr instanceof Transaction))
      tr = this.state.update(tr);
    else if (tr.startState != this.state)
      throw new Error("Dispatching a transaction starting from the wrong state");
    let trs = Transaction.append(tr);
    for (let t of trs)
      this.viewState.update(t);
    this.runTransactionListeners(trs);
    this.scheduleFlush();
  }
  scheduleFlush() {
    if (!this.willFlush && this.flushing == 0 && this.connected) {
      this.win.requestAnimationFrame(this.flushFunc);
      this.willFlush = true;
    }
  }
  flush() {
    this.observer.readSelectionRange();
    if (!this.connected)
      return;
    if (!this.viewState.pending.some((tr) => tr.selection) || this.inputState.composing)
      this.observer.pollSelection();
    let { flushedState, state } = this.viewState;
    let update = Wordgard.Update.create(this, flushedState, state, this.viewState.pending);
    this.willFlush = false;
    this.flushing = 1;
    this.lastFlush = Date.now();
    try {
      let domChanges = this.observer.takeDirty();
      this.observer.ignore(() => this.runUpdate(update, domChanges));
      this.viewState.flush();
      domChanges = null;
      for (let i = 0; ; i++) {
        if (i > 5) {
          console.warn("Editor flush loop restarted more than 5 times");
          break;
        }
        let write = this.domWriters;
        this.domWriters = [];
        for (let f of write)
          f(this);
        let flags = this.viewState.measure(this);
        let read = this.domReaders;
        this.domReaders = [];
        this.flushing = 2;
        for (let f of read)
          f(this);
        this.flushing = 1;
        if (!flags && !this.domWriters.length)
          break;
        update.flags |= flags;
        if (flags)
          this.runUpdate(Wordgard.Update.create(this, state, state, [], flags), null);
      }
    } finally {
      this.flushing = 0;
    }
    if (this.viewState.scrollTarget) {
      this.scrollTo(this.viewState.scrollTarget);
      this.viewState.scrollTarget = null;
    }
    if (!update.empty)
      for (let listener of this.state.facet(Wordgard.updateListener)) {
        try {
          listener(update);
        } catch (e) {
          logException(this.state, e, "update listener");
        }
      }
    this.checkDir();
  }
  scrollTo(target) {
    for (let handler of this.state.facet(Wordgard.scrollHandler)) {
      try {
        if (handler(this, target))
          return true;
      } catch (e) {
        logException(this.state, e, "scroll handler");
      }
    }
    let { from, to, assoc } = target;
    let rect = this.coordsAtPos(from, from == to ? assoc : 1);
    if (from != to) {
      let other = this.coordsAtPos(to, -1);
      let left = Math.min(rect.left, other.left), top2 = Math.min(rect.top, other.top);
      rect = new DOMRect(left, top2, Math.max(rect.right, other.right) - left, Math.max(rect.bottom, other.bottom) - top2);
    }
    let margins = this.getScrollMargins();
    let targetRect = new DOMRect(rect.left - margins.left, rect.top - margins.top, rect.width + margins.left + margins.right, rect.height + margins.top + margins.bottom);
    let { offsetWidth, offsetHeight } = this.scrollDOM;
    scrollRectIntoView(this.scrollDOM, targetRect, assoc, target.spec.x, target.spec.y, Math.max(Math.min(target.spec.xMargin, offsetWidth), -offsetWidth), Math.max(Math.min(target.spec.yMargin, offsetHeight), -offsetHeight), this.state.textLTR);
  }
  runUpdate(update, domChanges) {
    let composition = this.composing ? this.inputState.getCompositionInfo(this) : null;
    if (this.composing && !composition)
      this.inputState.abortComposition();
    let changes = domChanges ? addUpdated(update.changes.sections, domChanges) : update.changes.sections;
    let prevDocTile = this.docTile;
    if (!update.empty) {
      this.updatePlugins(update);
      this.inputState.update(update);
      this.showAnnouncements(update.transactions);
      if (this.state.facet(Wordgard.styleModule) != this.styleModules)
        this.mountStyles();
      this.updateAttrs();
    }
    this.docTile = prevDocTile.update(update.state, changes, this, composition);
    if ((composition?.wrapCursor || !composition && (prevDocTile != this.docTile || update.selectionSet || this.observer.selectionChanged)) && this.hasFocus)
      setDOMSelection(this);
    this.observer.clear();
    if (this.docTile != prevDocTile)
      for (let plugin of this.plugins)
        plugin.docUpdate(this);
  }
  updatePlugins(update) {
    let specs = update.state.facet(editorPlugin);
    let configChange = specs != update.startState.facet(editorPlugin);
    let newPlugins;
    if (configChange) {
      newPlugins = [];
      for (let spec of [cursorPlugin, ...specs]) {
        let found = this.plugins.findIndex((p) => p.spec == spec);
        if (found < 0) {
          let plugin = new PluginInstance(spec);
          newPlugins.push(plugin);
        } else {
          let plugin = this.plugins[found];
          plugin.mustUpdate = update;
          newPlugins.push(plugin);
        }
      }
      for (let plugin of this.plugins)
        if (!newPlugins.includes(plugin))
          plugin.remove(this);
      this.plugins = newPlugins;
      this.pluginMap.clear();
    } else {
      for (let p of this.plugins)
        p.mustUpdate = update;
    }
    for (let plugin of this.plugins)
      plugin.update(this);
    if (newPlugins && this.connected)
      for (let plugin of newPlugins)
        plugin.connect(this);
    if (update.state.facet(eventHandler) != update.startState.facet(eventHandler))
      this.inputState.ensureHandlers(update.state);
  }
  updateAttrs() {
    let editorAttrs = attrsFromFacet(this, Wordgard.editorAttributes, [
      "class",
      this.themeClasses + (this.inputState.notifiedFocused ? " wg-focused" : "")
    ]);
    let contentAttrs = attrsFromFacet(this, Wordgard.contentAttributes, [
      "aria-multiline",
      "true",
      ...this.state.readOnly ? ["aria-readonly", "true"] : [],
      "contenteditable",
      String(this.state.facet(Wordgard.editable)),
      "role",
      "textbox",
      "translate",
      "no",
      "id",
      this.id
    ]);
    let changedContent = updateAttributes(this.contentDOM, this.contentAttrs, contentAttrs);
    this.contentAttrs = contentAttrs;
    let changedEditor = updateAttributes(this.dom, this.editorAttrs, editorAttrs);
    this.editorAttrs = editorAttrs;
    return changedContent || changedEditor;
  }
  checkDir() {
    if (this.viewState.styleLTR != this.state.textLTR) {
      let value = GardState.textLTR.of(this.viewState.styleLTR);
      this.dispatch({
        effects: dirCompartment.get(this.state) == null ? GardState.appendConfig.of(GardState.prec.highest(dirCompartment.of(value))) : dirCompartment.reconfigure(value)
      });
    }
  }
  showAnnouncements(trs) {
    let first2 = true;
    for (let tr of trs)
      for (let effect of tr.effects)
        if (effect.is(Wordgard.announce)) {
          if (first2)
            this.announceDOM.textContent = "";
          first2 = false;
          let div = this.announceDOM.appendChild(document.createElement("div"));
          div.textContent = effect.value;
        }
  }
  mountStyles() {
    this.styleModules = this.state.facet(Wordgard.styleModule);
    let nonce = this.state.facet(Wordgard.cspNonce);
    StyleModule.mount(this.root, this.styleModules.concat(baseStyles).reverse(), nonce ? { nonce } : void 0);
  }
  scheduleDOMRead(read) {
    this.scheduleFlush();
    if (this.domReaders.indexOf(read) < 0)
      this.domReaders.push(read);
  }
  scheduleDOMWrite(write) {
    this.scheduleFlush();
    if (this.domWriters.indexOf(write) < 0)
      this.domWriters.push(write);
  }
  plugin(plugin) {
    let known = this.pluginMap.get(plugin);
    if (known === void 0 || known && known.spec != plugin)
      this.pluginMap.set(plugin, known = this.plugins.find((p) => p.spec == plugin && !p.deactivated) || null);
    return known && known.update(this).value;
  }
  ensureFlushed() {
    if (!this.connected)
      throw new Error("Editor is not connected to the DOM");
    if (this.willFlush && (this.viewState.pending.some((tr) => tr.docChanged) || this.observer.dirty)) {
      if (this.flushing == 1)
        throw new Error("Trying to read from unflushed editor during flush");
      if (this.flushing == 0)
        this.flush();
    }
  }
  moveToLineBoundary(start, forward) {
    this.ensureFlushed();
    return moveToLineBoundary(this, start, forward);
  }
  moveVertically(start, forward, distance, allowNode) {
    this.ensureFlushed();
    return moveVertically(this, start, forward, distance, allowNode);
  }
  domAtPos(pos, assoc = -1) {
    this.ensureFlushed();
    let tilePos = this.docTile.resolve(pos, assoc);
    return { node: tilePos.tile.dom, offset: tilePos.offset };
  }
  nodeDOM(pos) {
    this.ensureFlushed();
    let tile = this.docTile.nodeTile(pos);
    if (!tile || !isElt(tile.dom))
      return null;
    return tile.dom;
  }
  posAtDOM(node, offset = 0) {
    return this.inputState.posAtDOM(node, offset, 1);
  }
  nodeFromDOM(node) {
    let tile = this.docTile.nearest(node, true);
    if (!tile || tile == this.docTile)
      return null;
    let pos = tile.posBefore, n = this.state.doc.nodeAt(pos);
    return n && { pos, node: n };
  }
  posAtCoords(coords) {
    let elt = (this.root.elementFromPoint ? this.root : this.dom.ownerDocument).elementFromPoint(coords.x, coords.y);
    let tile = elt && this.docTile.nearest(elt) || this.docTile;
    let result = tile.posAtCoords(this.viewState.flushedState, coords.x, coords.y);
    for (let tr of this.viewState.pending)
      result = result.map(tr.changes);
    return result;
  }
  coordsAtPos(pos, assoc = -1) {
    this.ensureFlushed();
    return coordsAtPos(this, pos, assoc).rect;
  }
  coordsForElement(pos) {
    this.ensureFlushed();
    return this.docTile.coordsForElement(pos);
  }
  get hasFocus() {
    return (this.dom.ownerDocument.hasFocus() || browser.safari && this.inputState?.lastContextMenu > Date.now() - 3e4) && this.root.activeElement == this.contentDOM;
  }
  focus() {
    if (this.connected)
      this.observer.ignore(() => {
        this.contentDOM.focus({ preventScroll: true });
        if (this.willFlush && this.flushing == 0 && this.viewState.pending.some((tr) => tr.docChanged))
          this.flush();
        setDOMSelection(this);
      });
  }
  get themeClasses() {
    let scheme = this.state.facet(colorScheme);
    if (scheme == "auto")
      scheme = this.autoColorScheme;
    return styleID + " " + (scheme == "dark" ? baseDarkID : baseLightID) + " " + this.state.facet(theme$1);
  }
  static scrollIntoView(pos, options = {}) {
    let [from, to, assoc] = typeof pos == "number" ? [pos, pos, -1] : [pos.from, pos.to, pos.empty ? pos.headSide : pos.head < pos.anchor ? -1 : 1];
    return scrollIntoView.of(new ScrollTarget(from, to, assoc, {
      y: options.y || "nearest",
      x: options.x || "nearest",
      yMargin: options.yMargin ?? 5,
      xMargin: options.xMargin ?? 5
    }));
  }
  static label(label) {
    return Wordgard.contentAttributes.of(typeof label == "string" ? { "aria-label": label } : ((wg2) => ({ "aria-label": label(wg2.state) })));
  }
  static clipboardOutputFilter = clipboardOutputFilter;
  static clipboardOutputHTMLFilter = clipboardOutputHTMLFilter;
  static clipboardTextSerializer = clipboardTextSerializer;
  static clipboardOutputTextFilter = clipboardOutputTextFilter;
  static clipboardInputFilter = clipboardInputFilter;
  static clipboardInputHTMLFilter = clipboardInputHTMLFilter;
  static clipboardTextParser = clipboardTextParser;
  static clipboardInputTextFilter = clipboardInputTextFilter;
  static pasteHandler = pasteHandler;
  paste(html, text, plain = false) {
    doPaste(this, html, text || "", null, null, plain);
  }
  static dropHandler = dropHandler;
  static isFocusChange = isFocusChange;
  static styleModule = /* @__PURE__ */ GardState.Facet.define({ name: "styleModule" });
  static domEventHandler(event, handler) {
    return eventHandler.of({ event, handler });
  }
  static domEventObserver(event, observer) {
    return eventObserver.of({ event, observer });
  }
  static scrollHandler = /* @__PURE__ */ GardState.Facet.define({ name: "scrollHandler" });
  static exceptionSink = exceptionSink;
  static transactionListener = /* @__PURE__ */ GardState.Facet.define({
    name: "transactionListener"
  });
  runTransactionListeners(trs) {
    for (let l of this.state.facet(Wordgard.transactionListener)) {
      let has = this.pendingTransactionListeners.get(l);
      this.pendingTransactionListeners.set(l, has ? has.concat(trs) : trs);
    }
    for (; ; ) {
      let next = this.pendingTransactionListeners.keys().next();
      if (next.done)
        break;
      let trs2 = this.pendingTransactionListeners.get(next.value);
      this.pendingTransactionListeners.delete(next.value);
      next.value(trs2, this);
    }
  }
  static updateListener = /* @__PURE__ */ GardState.Facet.define({ name: "updateListener" });
  static editable = /* @__PURE__ */ GardState.Facet.define({
    name: "editable",
    combine: (values) => values.length ? values[0] : true
  });
  static cursorBlinkRate = cursorBlinkRate;
  static mouseSelectionStyle = mouseSelectionStyle;
  static dragMovesSelection = dragBehavior;
  getScrollMargins() {
    let left = 0, right = 0, top2 = 0, bottom = 0;
    for (let source of this.state.facet(Wordgard.coveredMargins)) {
      let m = source(this);
      if (m) {
        if (m.left != null)
          left = Math.max(left, m.left);
        if (m.right != null)
          right = Math.max(right, m.right);
        if (m.top != null)
          top2 = Math.max(top2, m.top);
        if (m.bottom != null)
          bottom = Math.max(bottom, m.bottom);
      }
    }
    return { left, right, top: top2, bottom };
  }
  static theme(spec) {
    let prefix = StyleModule.newName();
    return [theme$1.of(prefix), Wordgard.styleModule.of(buildTheme(`.${prefix}`, spec, {
      "&dark": `.${prefix}.${baseDarkID}`,
      "&light": `.${prefix}.${baseLightID}`
    }))];
  }
  static colorScheme = colorScheme;
  configureColorScheme(scheme) {
    if (this.autoColorScheme == scheme)
      return;
    this.autoColorScheme = scheme;
    if (!this.state.facet(colorScheme))
      this.observer.ignore(() => this.updateAttrs());
  }
  static styles(spec) {
    return GardState.prec.lowest(Wordgard.styleModule.of(buildTheme("." + styleID, spec, lightDarkIDs)));
  }
  static scrolling(height) {
    return Wordgard.theme({
      "&": {
        height: typeof height == "number" ? `${height}px` : height
      },
      "wg-scroller": {
        overflowY: "auto"
      }
    });
  }
  static cspNonce = /* @__PURE__ */ GardState.Facet.define({
    name: "cspNonce",
    combine: (values) => values.length ? values[0] : ""
  });
  static contentAttributes = /* @__PURE__ */ GardState.Facet.define({ name: "contentAttributes" });
  static editorAttributes = /* @__PURE__ */ GardState.Facet.define({ name: "editorAttributes" });
  static announce = /* @__PURE__ */ Transaction.Effect.define({ name: "announce" });
  static DocTile = DocTile;
  static coveredMargins = /* @__PURE__ */ GardState.Facet.define({ name: "coveredMargins" });
  static findFromDOM(elt) {
    let wg2 = elt.wg;
    return wg2 instanceof Wordgard ? wg2 : null;
  }
}
let _wrapElement = null;
function wrapElementConstructor() {
  let ctor = class extends HTMLElement {
    wg;
    constructor(wg2) {
      super();
      this.wg = wg2;
    }
    connectedCallback() {
      this.wg && this.wg.setConnected(true);
    }
    disconnectedCallback() {
      this.wg && this.wg.setConnected(false);
    }
  };
  for (let i = 0; ; i++) {
    let name = "wordgard-editor" + (i ? "-" + i : "");
    if (!customElements.get(name)) {
      customElements.define(name, ctor);
      break;
    }
  }
  return ctor;
}
function createWrapElement(wg2) {
  if (!_wrapElement)
    _wrapElement = wrapElementConstructor();
  return new _wrapElement(wg2);
}
function attrsFromFacet(wg2, facet, base) {
  for (let sources = wg2.state.facet(facet), i = sources.length - 1; i >= 0; i--) {
    let source = sources[i], value = typeof source == "function" ? source(wg2) : source;
    for (let attr in value) {
      let attrVal = value[attr];
      if (attrVal != null)
        Attributes.push(base, attr, attrVal);
    }
  }
  return base;
}
Wordgard = /* @__PURE__ */ (function(Wordgard2) {
  function logException2(state, exception, context) {
  }
  Wordgard2.logException = logException2;
  class Plugin {
    create;
    extension;
    constructor(create, buildExtensions) {
      this.create = create;
      this.extension = buildExtensions(this);
    }
    static define(create, provide) {
      return new Wordgard2.Plugin(create, (plugin) => {
        let ext = [editorPlugin.of(plugin)];
        if (provide)
          ext.push(provide(plugin));
        return ext;
      });
    }
    static fromClass(cls, provide) {
      return Wordgard2.Plugin.define((wg2) => new cls(wg2), provide);
    }
    eventHandler(event, handler) {
      return eventHandler.of({ event, handler: (event2, wg2) => {
        let value = wg2.plugin(this);
        return value ? handler(event2, wg2, value) : false;
      } });
    }
    eventObserver(event, observer) {
      return eventObserver.of({ event, observer: (event2, wg2) => {
        let value = wg2.plugin(this);
        if (value)
          observer(event2, wg2, value);
      } });
    }
    toString() {
      return "Plugin";
    }
  }
  Wordgard2.Plugin = Plugin;
  class Update {
    editor;
    startState;
    state;
    transactions;
    flags;
    changes;
    constructor(editor, startState, state, transactions, flags) {
      this.editor = editor;
      this.startState = startState;
      this.state = state;
      this.transactions = transactions;
      this.flags = flags;
      if (transactions.length) {
        this.changes = transactions[0].changes;
        for (let i = 1; i < transactions.length; i++)
          this.changes = this.changes.compose(transactions[i].changes);
      } else {
        this.changes = ChangeSet.empty(startState.doc.length);
      }
    }
    static create(wg2, startState, state, transactions, flags = 0) {
      return new Wordgard2.Update(wg2, startState, state, transactions, flags);
    }
    get geometryChanged() {
      return this.docChanged || (this.flags & 2) > 0;
    }
    get focusChanged() {
      return (this.flags & 1) > 0;
    }
    get docChanged() {
      return !this.changes.empty;
    }
    get selectionSet() {
      return this.transactions.some((tr) => tr.selection);
    }
    get empty() {
      return this.flags == 0 && this.transactions.length == 0;
    }
  }
  Wordgard2.Update = Update;
  return Wordgard2;
})(Wordgard);
const editorPlugin = /* @__PURE__ */ GardState.Facet.define({ name: "editorPlugin" });
const cursorPlugin = /* @__PURE__ */ Wordgard.Plugin.fromClass(CursorLayer);
class PluginInstance {
  spec;
  mustUpdate = null;
  value = null;
  deactivated = false;
  constructor(spec) {
    this.spec = spec;
  }
  update(wg2) {
    if (!this.value) {
      if (!this.deactivated) {
        try {
          this.value = this.spec.create(wg2);
        } catch (e) {
          logException(wg2.state, e, "Wordgard plugin crashed");
          this.deactivate(null);
        }
      }
    } else if (this.mustUpdate) {
      let update = this.mustUpdate;
      this.mustUpdate = null;
      if (this.value.update) {
        try {
          this.value.update(update);
        } catch (e) {
          logException(update.state, e, "Wordgard plugin crashed");
          if (wg2.connected && this.value.disconnect)
            try {
              this.value.disconnect(wg2);
            } catch {
            }
          this.deactivate(wg2);
        }
      }
    }
    return this;
  }
  docUpdate(wg2) {
    if (this.value?.docUpdate) {
      try {
        this.value.docUpdate(wg2);
      } catch (e) {
        logException(wg2.state, e, "doc update listener");
      }
    }
  }
  connect(wg2) {
    if (this.value?.connect) {
      try {
        this.value.connect(wg2);
      } catch (e) {
        logException(wg2.state, e, "Wordgard plugin crashed");
        this.deactivate(wg2);
      }
    }
  }
  disconnect(wg2) {
    if (!this.value?.disconnect)
      return;
    try {
      this.value.disconnect(wg2);
    } catch (e) {
      logException(wg2.state, e, "Wordgard plugin crashed");
      this.deactivate(wg2);
    }
  }
  remove(wg2) {
    if (wg2.connected)
      this.disconnect(wg2);
    if (this.value?.remove)
      try {
        this.value.remove(wg2);
      } catch (e) {
        logException(wg2.state, e, "Wordgard plugin crashed");
      }
  }
  deactivate(remove2) {
    if (remove2 && this.value?.remove)
      try {
        this.value.remove(remove2);
      } catch {
      }
    this.deactivated = true;
    this.value = null;
  }
}
const Outside = "-10000px";
class TooltipViewManager {
  facet;
  createTooltipView;
  removeTooltipView;
  input;
  tooltips;
  tooltipViews;
  constructor(wg2, facet, createTooltipView, removeTooltipView) {
    this.facet = facet;
    this.createTooltipView = createTooltipView;
    this.removeTooltipView = removeTooltipView;
    this.input = wg2.state.facet(facet);
    this.tooltips = this.input.filter((t) => t);
    let prev = null;
    this.tooltipViews = this.tooltips.map((t) => prev = createTooltipView(t, prev));
  }
  update(update, above) {
    let input = update.state.facet(this.facet);
    let tooltips = input.filter((x) => x);
    if (input === this.input) {
      for (let t of this.tooltipViews)
        if (t.update)
          t.update(update);
      return false;
    }
    let tooltipViews = [], newAbove = above ? [] : null;
    for (let i = 0; i < tooltips.length; i++) {
      let tip = tooltips[i], known = -1;
      if (!tip)
        continue;
      for (let i2 = 0; i2 < this.tooltips.length; i2++) {
        let other = this.tooltips[i2];
        if (other && other.create == tip.create)
          known = i2;
      }
      if (known < 0) {
        tooltipViews[i] = this.createTooltipView(tip, i ? tooltipViews[i - 1] : null);
        if (newAbove)
          newAbove[i] = !!tip.above;
      } else {
        let tooltipView = tooltipViews[i] = this.tooltipViews[known];
        if (newAbove)
          newAbove[i] = above[known];
        if (tooltipView.update)
          tooltipView.update(update);
      }
    }
    for (let t of this.tooltipViews)
      if (tooltipViews.indexOf(t) < 0) {
        this.removeTooltipView(t);
        if (update.editor.connected)
          t.disconnect?.(update.editor);
        t.remove?.(update.editor);
      }
    if (above) {
      newAbove.forEach((val, i) => above[i] = val);
      above.length = newAbove.length;
    }
    this.input = input;
    this.tooltips = tooltips;
    this.tooltipViews = tooltipViews;
    return true;
  }
}
const tooltipConfig = /* @__PURE__ */ GardState.Facet.define({
  name: "tooltipConfig",
  combine: (values) => ({
    position: browser.ios ? "absolute" : values.find((conf) => conf.position)?.position || "fixed",
    parent: values.find((conf) => conf.parent)?.parent || null,
    tooltipSpace: values.find((conf) => conf.tooltipSpace)?.tooltipSpace || ((wg2) => windowRect(wg2.win))
  })
});
const knownHeight = /* @__PURE__ */ (() => /* @__PURE__ */ new WeakMap())();
const tooltipPlugin = /* @__PURE__ */ Wordgard.Plugin.fromClass(class {
  wg;
  manager;
  above = [];
  inView = true;
  position;
  madeAbsolute = false;
  parent;
  classes;
  intersectionObserver;
  resizeObserver;
  lastTransaction = 0;
  measureTimeout = -1;
  constructor(wg2) {
    this.wg = wg2;
    let config = wg2.state.facet(tooltipConfig);
    this.position = config.position;
    this.parent = config.parent;
    this.classes = wg2.themeClasses;
    this.createContainer();
    this.measure = this.measure.bind(this);
    this.resizeObserver = typeof ResizeObserver == "function" ? new ResizeObserver(() => this.measureSoon()) : null;
    this.manager = new TooltipViewManager(wg2, Tooltip.show, (t, p) => this.createTooltip(t, p), (t) => {
      if (this.resizeObserver)
        this.resizeObserver.unobserve(t.dom);
      t.dom.remove();
    });
    this.above = this.manager.tooltips.map((t) => !!t.above);
    this.intersectionObserver = typeof IntersectionObserver == "function" ? new IntersectionObserver((entries) => {
      if (Date.now() > this.lastTransaction - 50 && entries.length > 0 && entries[entries.length - 1].intersectionRatio < 1)
        this.measureSoon();
    }, { threshold: [1] }) : null;
    this.observeIntersection();
    this.maybeMeasure();
  }
  createContainer() {
    if (this.parent) {
      this.container = document.createElement("wg-tooltip-root");
      this.container.style.position = "relative";
      this.container.className = this.wg.themeClasses;
      this.parent.appendChild(this.container);
    } else {
      this.container = this.wg.dom;
    }
  }
  observeIntersection() {
    if (this.intersectionObserver && this.wg.connected) {
      this.intersectionObserver.disconnect();
      for (let tooltip of this.manager.tooltipViews)
        this.intersectionObserver.observe(tooltip.dom);
    }
  }
  measureSoon() {
    if (this.measureTimeout < 0)
      this.measureTimeout = setTimeout(() => {
        this.measureTimeout = -1;
        this.maybeMeasure();
      }, 50);
  }
  update(update) {
    if (update.transactions.length)
      this.lastTransaction = Date.now();
    let updated = this.manager.update(update, this.above);
    if (updated)
      this.observeIntersection();
    let shouldMeasure = updated || update.geometryChanged;
    let newConfig = update.state.facet(tooltipConfig);
    if (newConfig.position != this.position && !this.madeAbsolute) {
      this.position = newConfig.position;
      for (let t of this.manager.tooltipViews)
        t.dom.style.position = this.position;
      shouldMeasure = true;
    }
    if (newConfig.parent != this.parent) {
      if (this.parent)
        this.container.remove();
      this.parent = newConfig.parent;
      this.createContainer();
      for (let t of this.manager.tooltipViews)
        this.container.appendChild(t.dom);
      shouldMeasure = true;
    } else if (this.parent && this.wg.themeClasses != this.classes) {
      this.classes = this.container.className = this.wg.themeClasses;
    }
    if (shouldMeasure)
      this.maybeMeasure();
  }
  createTooltip(tooltip, prev) {
    let tooltipView = tooltip.create(this.wg);
    let before = prev ? prev.dom : null;
    tooltipView.dom.classList.add("wg-tooltip");
    if (tooltip.arrow && !tooltipView.dom.querySelector(".wg-tooltip > wg-tooltip-arrow")) {
      let arrow = document.createElement("wg-tooltip-arrow");
      tooltipView.dom.appendChild(arrow);
    }
    tooltipView.dom.style.position = this.position;
    tooltipView.dom.style.top = Outside;
    tooltipView.dom.style.left = "0px";
    this.container.insertBefore(tooltipView.dom, before);
    if (this.wg.connected)
      tooltipView.connect?.(this.wg);
    if (this.resizeObserver && this.wg.connected)
      this.resizeObserver.observe(tooltipView.dom);
    return tooltipView;
  }
  connect(wg2) {
    wg2.win.addEventListener("resize", this.measureSoon = this.measureSoon.bind(this));
    for (let t of this.manager.tooltipViews) {
      t.connect?.(wg2);
      if (this.resizeObserver)
        this.resizeObserver.observe(t.dom);
    }
    this.observeIntersection();
  }
  disconnect(wg2) {
    this.wg.win.removeEventListener("resize", this.measureSoon);
    for (let t of this.manager.tooltipViews) {
      t.disconnect?.(wg2);
      if (this.resizeObserver)
        this.resizeObserver.unobserve(t.dom);
    }
    if (this.intersectionObserver)
      this.intersectionObserver.disconnect();
  }
  remove() {
    for (let tooltipView of this.manager.tooltipViews) {
      tooltipView.dom.remove();
      if (this.wg.connected)
        tooltipView.disconnect?.(this.wg);
      tooltipView.remove?.(this.wg);
    }
    if (this.parent)
      this.container.remove();
    clearTimeout(this.measureTimeout);
  }
  measure() {
    let measure = this.readMeasure();
    this.wg.scheduleDOMWrite(() => this.writeMeasure(measure));
  }
  readMeasure() {
    let makeAbsolute = false;
    if (this.position == "fixed" && this.manager.tooltipViews.length) {
      let { dom } = this.manager.tooltipViews[0];
      if (browser.safari) {
        let rect = dom.getBoundingClientRect();
        makeAbsolute = Math.abs(rect.top + 1e4) > 1 || Math.abs(rect.left) > 1;
      } else {
        makeAbsolute = !!dom.offsetParent && dom.offsetParent != this.container.ownerDocument.body;
      }
    }
    let wrapper = this.parent || this.container, wrapperRect = wrapper.getBoundingClientRect();
    let scale = getScale(wrapper, wrapperRect);
    let visible = this.wg.scrollDOM.getBoundingClientRect(), margins = this.wg.getScrollMargins();
    let visLeft = visible.left + margins.left, visTop = visible.top + margins.top;
    return {
      visible: new DOMRect(visLeft, visTop, visible.right - margins.right - visLeft, visible.bottom - margins.bottom - visTop),
      parent: wrapperRect,
      pos: this.manager.tooltips.map((t, i) => {
        let tv = this.manager.tooltipViews[i];
        return tv.getCoords ? tv.getCoords(t.pos) : this.wg.coordsAtPos(t.pos);
      }),
      size: this.manager.tooltipViews.map(({ dom }) => dom.getBoundingClientRect()),
      space: this.wg.state.facet(tooltipConfig).tooltipSpace(this.wg),
      scale,
      makeAbsolute
    };
  }
  writeMeasure(measured) {
    if (measured.makeAbsolute) {
      this.madeAbsolute = true;
      this.position = "absolute";
      for (let t of this.manager.tooltipViews)
        t.dom.style.position = "absolute";
    }
    let { visible, space, scale: { scaleX, scaleY } } = measured;
    let others = [];
    for (let i = 0; i < this.manager.tooltips.length; i++) {
      let tooltip = this.manager.tooltips[i], tView = this.manager.tooltipViews[i], { dom } = tView;
      let pos = measured.pos[i], size = measured.size[i];
      if (!pos || tooltip.clip !== false && (pos.bottom <= Math.max(visible.top, space.top) || pos.top >= Math.min(visible.bottom, space.bottom) || pos.right < Math.max(visible.left, space.left) - 0.1 || pos.left > Math.min(visible.right, space.right) + 0.1)) {
        dom.style.top = Outside;
        continue;
      }
      let arrow = tooltip.arrow ? tView.dom.querySelector("wg-tooltip-arrow") : null;
      let arrowHeight = arrow ? 7 : 0;
      let width = size.right - size.left, height = knownHeight.get(tView) ?? size.bottom - size.top;
      let offset = tView.offset || noOffset, ltr = this.wg.state.textLTR;
      let left = size.width > space.right - space.left ? ltr ? space.left : space.right - size.width : ltr ? Math.max(space.left, Math.min(pos.left - (arrow ? 14 : 0) + offset.x, space.right - width)) : Math.min(Math.max(space.left, pos.left - width + (arrow ? 14 : 0) - offset.x), space.right - width);
      let above = this.above[i];
      if (!tooltip.strictSide && (above ? pos.top - height - arrowHeight - offset.y < space.top : pos.bottom + height + arrowHeight + offset.y > space.bottom) && above == space.bottom - pos.bottom > pos.top - space.top)
        above = this.above[i] = !above;
      let spaceVert = (above ? pos.top - space.top : space.bottom - pos.bottom) - arrowHeight;
      if (spaceVert < height && tView.resize !== false) {
        if (spaceVert < 15) {
          dom.style.top = Outside;
          continue;
        }
        knownHeight.set(tView, height);
        dom.style.height = (height = spaceVert) / scaleY + "px";
      } else if (dom.style.height) {
        dom.style.height = "";
      }
      let top2 = above ? pos.top - height - arrowHeight - offset.y : pos.bottom + arrowHeight + offset.y;
      let right = left + width;
      if (tView.overlap !== true) {
        for (let r of others)
          if (r.left < right && r.right > left && r.top < top2 + height && r.bottom > top2)
            top2 = above ? r.top - height - 2 - arrowHeight : r.bottom + arrowHeight + 2;
      }
      if (this.position == "absolute") {
        dom.style.top = (top2 - measured.parent.top) / scaleY + "px";
        setLeftStyle(dom, (left - measured.parent.left) / scaleX);
      } else {
        dom.style.top = top2 / scaleY + "px";
        setLeftStyle(dom, left / scaleX);
      }
      if (arrow) {
        let arrowLeft = pos.left + (ltr ? offset.x : -offset.x) - (left + 14 - 7);
        arrow.style.left = arrowLeft / scaleX + "px";
      }
      if (tView.overlap !== true)
        others.push({ left, top: top2, right, bottom: top2 + height });
      dom.classList.toggle("wg-tooltip-above", above);
      dom.classList.toggle("wg-tooltip-below", !above);
      if (tView.positioned)
        tView.positioned(measured.space);
    }
  }
  maybeMeasure() {
    if (this.manager.tooltips.length)
      this.wg.scheduleDOMRead(this.measure);
  }
}, (plugin) => plugin.eventObserver("scroll", (event, wg2, value) => value.maybeMeasure()));
function setLeftStyle(elt, value) {
  let current = parseInt(elt.style.left, 10);
  if (isNaN(current) || Math.abs(value - current) > 1)
    elt.style.left = value + "px";
}
const styles = /* @__PURE__ */ Wordgard.styles({
  ".wg-tooltip": {
    zIndex: 300,
    boxSizing: "border-box",
    backgroundColor: "var(--wg-panel-color)",
    boxShadow: "0 0 8px 0 rgba(128, 128, 128, 0.2)",
    font: "var(--wg-dialog-font)"
  },
  ".wg-tooltip-section:not(:first-child)": {
    borderTop: "1px solid var(--wg-border-color)"
  },
  "wg-tooltip-arrow": {
    display: "block",
    height: `${7}px`,
    width: `${7 * 2}px`,
    position: "absolute",
    zIndex: -1,
    overflow: "hidden",
    "&:before, &:after": {
      content: "''",
      position: "absolute",
      width: 0,
      height: 0,
      borderLeft: `${7}px solid transparent`,
      borderRight: `${7}px solid transparent`
    },
    ".wg-tooltip-above &": {
      bottom: `-${7}px`,
      "&:before": {
        borderTop: `${7}px solid var(--wg-border-color)`
      },
      "&:after": {
        borderTop: `${7}px solid var(--wg-panel-color)`,
        bottom: "1px"
      }
    },
    ".wg-tooltip-below &": {
      top: `-${7}px`,
      "&:before": {
        borderBottom: `${7}px solid var(--wg-border-color)`
      },
      "&:after": {
        borderBottom: `${7}px solid var(--wg-panel-color)`,
        top: "1px"
      }
    }
  }
});
const closeHoverTooltipEffect = /* @__PURE__ */ Transaction.Effect.define({ name: "closeHover" });
const Tooltip = /* @__PURE__ */ (function(Tooltip2) {
  function configure(config = {}) {
    return tooltipConfig.of(config);
  }
  Tooltip2.configure = configure;
  Tooltip2.show = GardState.Facet.define({
    name: "tooltip",
    enables: [tooltipPlugin, styles]
  });
  function get(wg2, tooltip) {
    let plugin = wg2.plugin(tooltipPlugin);
    if (!plugin)
      return null;
    let found = plugin.manager.tooltips.findIndex(typeof tooltip == "function" ? (p) => p.create == tooltip : (p) => p == tooltip);
    return found < 0 ? null : plugin.manager.tooltipViews[found];
  }
  Tooltip2.get = get;
  function reposition(wg2) {
    let plugin = wg2.plugin(tooltipPlugin);
    if (plugin)
      plugin.maybeMeasure();
  }
  Tooltip2.reposition = reposition;
  function hover(source, options = {}) {
    let setHover = Transaction.Effect.define();
    let hoverState = GardState.Field.define({
      create() {
        return [];
      },
      update(value, tr) {
        if (value.length) {
          if (options.hideOnChange && (tr.docChanged || tr.selection))
            value = [];
          else if (options.hideOn)
            value = value.filter((v) => !options.hideOn(tr, v));
          if (tr.docChanged) {
            let mapped = [];
            for (let tooltip of value) {
              let newPos = tr.changes.mapPos(tooltip.pos, -1, "around");
              if (newPos != null) {
                let copy2 = Object.assign(/* @__PURE__ */ Object.create(null), tooltip);
                copy2.pos = newPos;
                if (copy2.end != null)
                  copy2.end = tr.changes.mapPos(copy2.end);
                mapped.push(copy2);
              }
            }
            value = mapped;
          }
        }
        for (let effect of tr.effects) {
          if (effect.is(setHover))
            value = effect.value;
          if (effect.is(closeHoverTooltipEffect))
            value = [];
        }
        return value;
      },
      provide: (f) => showHoverTooltip.from(f)
    });
    return {
      active: hoverState,
      extension: [
        hoverState,
        Wordgard.Plugin.define((wg2) => new HoverPlugin(wg2, source, hoverState, setHover, options.hoverTime || 300)),
        showHoverTooltipHost
      ]
    };
  }
  Tooltip2.hover = hover;
  (function(hover2) {
    function has(state) {
      return state.facet(showHoverTooltip).some((x) => x);
    }
    hover2.has = has;
    hover2.closeAll = closeHoverTooltipEffect.of(null);
  })(hover = Tooltip2.hover || (Tooltip2.hover = {}));
  return Tooltip2;
})({});
const noOffset = { x: 0, y: 0 };
const showHoverTooltip = /* @__PURE__ */ GardState.Facet.define({
  name: "showHoverTooltip",
  combine: (inputs) => inputs.reduce((a, i) => a.concat(i), [])
});
class HoverTooltipHost {
  wg;
  manager;
  dom;
  connected = false;
  static create(wg2) {
    return new HoverTooltipHost(wg2);
  }
  constructor(wg2) {
    this.wg = wg2;
    this.dom = document.createElement("wg-tooltip-hover");
    this.manager = new TooltipViewManager(wg2, showHoverTooltip, (t, p) => this.createHostedView(t, p), (t) => t.dom.remove());
  }
  createHostedView(tooltip, prev) {
    let hostedView = tooltip.create(this.wg);
    hostedView.dom.classList.add("wg-tooltip-section");
    this.dom.insertBefore(hostedView.dom, prev ? prev.dom.nextSibling : this.dom.firstChild);
    if (this.connected && hostedView.connect)
      hostedView.connect(this.wg);
    return hostedView;
  }
  connect(wg2) {
    for (let t of this.manager.tooltipViews)
      t.connect?.(wg2);
    this.connected = true;
  }
  disconnect(wg2) {
    for (let t of this.manager.tooltipViews)
      t.disconnect?.(wg2);
    this.connected = false;
  }
  positioned(space) {
    for (let hostedView of this.manager.tooltipViews) {
      if (hostedView.positioned)
        hostedView.positioned(space);
    }
  }
  update(update) {
    this.manager.update(update);
  }
  remove(wg2) {
    for (let t of this.manager.tooltipViews)
      t.remove?.(wg2);
  }
  passProp(name) {
    let value = void 0;
    for (let view of this.manager.tooltipViews) {
      let given = view[name];
      if (given !== void 0) {
        if (value === void 0)
          value = given;
        else if (value !== given)
          return void 0;
      }
    }
    return value;
  }
  get offset() {
    return this.passProp("offset");
  }
  get getCoords() {
    return this.passProp("getCoords");
  }
  get overlap() {
    return this.passProp("overlap");
  }
  get resize() {
    return this.passProp("resize");
  }
}
const showHoverTooltipHost = /* @__PURE__ */ Tooltip.show.derive((state) => {
  let tooltips = state.facet(showHoverTooltip);
  if (tooltips.length === 0)
    return null;
  return {
    pos: Math.min(...tooltips.map((t) => t.pos)),
    end: Math.max(...tooltips.map((t) => t.end ?? t.pos)),
    create: HoverTooltipHost.create,
    above: tooltips[0].above,
    arrow: tooltips.some((t) => t.arrow)
  };
});
class HoverPlugin {
  wg;
  source;
  field;
  setHover;
  hoverTime;
  lastMove;
  hoverTimeout = -1;
  restartTimeout = -1;
  pending = null;
  constructor(wg2, source, field, setHover, hoverTime) {
    this.wg = wg2;
    this.source = source;
    this.field = field;
    this.setHover = setHover;
    this.hoverTime = hoverTime;
    this.lastMove = { x: 0, y: 0, target: wg2.dom, time: 0 };
    this.checkHover = this.checkHover.bind(this);
    wg2.dom.addEventListener("mouseleave", this.mouseleave = this.mouseleave.bind(this));
    wg2.dom.addEventListener("mousemove", this.mousemove = this.mousemove.bind(this));
  }
  update() {
    if (this.pending) {
      this.pending = null;
      clearTimeout(this.restartTimeout);
      this.restartTimeout = setTimeout(() => this.startHover(), 20);
    }
  }
  get active() {
    return this.wg.state.field(this.field);
  }
  checkHover() {
    this.hoverTimeout = -1;
    if (this.active.length)
      return;
    let hovered = Date.now() - this.lastMove.time;
    if (hovered < this.hoverTime)
      this.hoverTimeout = setTimeout(this.checkHover, this.hoverTime - hovered);
    else
      this.startHover();
  }
  startHover() {
    clearTimeout(this.restartTimeout);
    let { wg: wg2, lastMove } = this;
    let { pos, side } = wg2.posAtCoords(lastMove);
    let open = this.source(wg2, pos, side || -1);
    if (open?.then) {
      let pending = this.pending = { pos };
      open.then((result) => {
        if (this.pending == pending) {
          this.pending = null;
          if (result && !(Array.isArray(result) && !result.length))
            wg2.dispatch({ effects: this.setHover.of(Array.isArray(result) ? result : [result]) });
        }
      }, (e) => logException(wg2.state, e, "hover tooltip"));
    } else if (open && !(Array.isArray(open) && !open.length)) {
      wg2.dispatch({ effects: this.setHover.of(Array.isArray(open) ? open : [open]) });
    }
  }
  get tooltip() {
    let plugin = this.wg.plugin(tooltipPlugin);
    let index = plugin ? plugin.manager.tooltips.findIndex((t) => t.create == HoverTooltipHost.create) : -1;
    return index > -1 ? plugin.manager.tooltipViews[index] : null;
  }
  mousemove(event) {
    this.lastMove = { x: event.clientX, y: event.clientY, target: event.target, time: Date.now() };
    if (this.hoverTimeout < 0)
      this.hoverTimeout = setTimeout(this.checkHover, this.hoverTime);
    let { active, tooltip } = this;
    if (active.length && tooltip && !isInTooltip(tooltip.dom, event) || this.pending) {
      let { pos } = active[0] || this.pending, end = active[0]?.end ?? pos;
      if (pos == end ? this.wg.posAtCoords(this.lastMove).pos != pos : !isOverRange(this.wg, pos, end, event.clientX, event.clientY)) {
        this.wg.dispatch({ effects: this.setHover.of([]) });
        this.pending = null;
      }
    }
  }
  mouseleave(event) {
    clearTimeout(this.hoverTimeout);
    this.hoverTimeout = -1;
    let { active } = this;
    if (active.length) {
      let { tooltip } = this;
      let inTooltip = tooltip && tooltip.dom.contains(event.relatedTarget);
      if (!inTooltip)
        this.wg.dispatch({ effects: this.setHover.of([]) });
      else
        this.watchTooltipLeave(tooltip.dom);
    }
  }
  watchTooltipLeave(tooltip) {
    let watch = (event) => {
      tooltip.removeEventListener("mouseleave", watch);
      if (this.active.length && !this.wg.dom.contains(event.relatedTarget))
        this.wg.dispatch({ effects: this.setHover.of([]) });
    };
    tooltip.addEventListener("mouseleave", watch);
  }
  remove() {
    clearTimeout(this.hoverTimeout);
    this.wg.dom.removeEventListener("mouseleave", this.mouseleave);
    this.wg.dom.removeEventListener("mousemove", this.mousemove);
  }
}
const tooltipMargin = 4;
function isInTooltip(tooltip, event) {
  let { left, right, top: top2, bottom } = tooltip.getBoundingClientRect(), arrow;
  if (arrow = tooltip.querySelector(".wg-tooltip-arrow")) {
    let arrowRect = arrow.getBoundingClientRect();
    top2 = Math.min(arrowRect.top, top2);
    bottom = Math.max(arrowRect.bottom, bottom);
  }
  return event.clientX >= left - tooltipMargin && event.clientX <= right + tooltipMargin && event.clientY >= top2 - tooltipMargin && event.clientY <= bottom + tooltipMargin;
}
function isOverRange(wg2, from, to, x, y, margin) {
  let rect = wg2.contentDOM.getBoundingClientRect();
  if (rect.left > x || rect.right < x || rect.top > y || rect.bottom < y)
    return false;
  let pos = wg2.posAtCoords({ x, y }).pos;
  return pos >= from && pos <= to;
}
const Dialog = /* @__PURE__ */ (function(Dialog2) {
  function show(wg2, config) {
    let resolve;
    let result = new Promise((r) => resolve = r);
    let hint = config.positioningHint === true ? PositioningHint.get() : config.positioningHint;
    let tooltip = hint || !config.tooltip ? null : {
      ...config.tooltip,
      create: (wg3) => createDialog(wg3, dialog)
    }, offset = null;
    if (hint) {
      let editorRect = wg2.dom.getBoundingClientRect();
      offset = {
        x: wg2.state.textLTR ? hint.left - editorRect.left : editorRect.right - hint.right,
        y: hint.bottom - editorRect.top
      };
    }
    let dialog = new OpenDialog(config, resolve, tooltip, offset);
    let effects = [openDialog.of(dialog)];
    if (!wg2.state.field(dialogs, false))
      effects.push(GardState.appendConfig.of([dialogs, renderDialogs]));
    wg2.dispatch({ effects });
    wg2.scheduleDOMRead(() => {
      if (!wg2.state.field(dialogs).includes(dialog))
        dialog.resolve(null);
    });
    return {
      close: () => doCloseDialog(wg2, dialog),
      result
    };
  }
  Dialog2.show = show;
  function get(wg2, key) {
    let active = wg2.state.field(dialogs, false);
    let found = active && active.find((d) => d.spec.key === key);
    if (!found)
      return null;
    return { dom: dialogDOM(wg2, found), close: () => doCloseDialog(wg2, found) };
  }
  Dialog2.get = get;
  return Dialog2;
})({});
function dialogDOM(wg2, dialog) {
  let plugin = wg2.plugin(renderDialogs);
  let index = plugin ? plugin.active.indexOf(dialog) : -1;
  return index > -1 ? plugin.elements[index] : null;
}
function doCloseDialog(wg2, dialog) {
  let active = wg2.state.field(dialogs, false);
  if (active && active.includes(dialog)) {
    let dom = dialogDOM(wg2, dialog);
    if (dom && dom.contains(wg2.win.document.activeElement))
      wg2.focus();
    wg2.dispatch({ effects: closeDialog.of(dialog) });
  }
}
function createDialog(wg2, dialog) {
  let config = dialog.spec;
  let content = config.content ? config.content(wg2, () => done(null)) : null;
  if (!content) {
    content = document.createElement("form");
    content.className = "wg-form";
    if (config.input) {
      let input = document.createElement("input");
      for (let attr in config.input) {
        if (attr == "style")
          input.style.cssText = config.input[attr];
        else
          input.setAttribute(attr, config.input[attr]);
      }
      if (/^(text|password|number|email|tel|url)$/.test(input.type))
        input.classList.add("wg-textfield");
      if (!input.name)
        input.name = "input";
      let label = content.appendChild(document.createElement("label"));
      if (config.label)
        label.append(config.label + ": ");
      label.append(input);
    } else if (config.label) {
      content.append(document.createTextNode(config.label));
    }
    let button = document.createElement("button");
    button.className = "wg-dialog-button";
    button.type = "submit";
    content.append(" ", button);
    button.append(config.submitLabel ?? "OK");
  }
  let forms = content.nodeName == "FORM" ? [content] : content.querySelectorAll("form");
  for (let i = 0; i < forms.length; i++) {
    let form = forms[i];
    form.addEventListener("keydown", (event) => {
      if (event.keyCode == 13) {
        event.preventDefault();
        done(form);
      }
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      done(form);
    });
  }
  let close = document.createElement("button");
  close.onclick = () => done(null);
  close.setAttribute("aria-label", phrases.get(wg2.state, "dialog_close"));
  close.className = "wg-dialog-close";
  close.type = "button";
  close.append("×");
  let dom = document.createElement("dialog");
  dom.open = true;
  dom.append(content, close);
  dom.addEventListener("keydown", (event) => {
    if (event.keyCode == 27) {
      event.preventDefault();
      done(null);
    }
  });
  if (config.class)
    dom.className = config.class;
  function done(form) {
    dialog.resolve(form);
    doCloseDialog(wg2, dialog);
  }
  let focus = null;
  if (config.focus) {
    if (typeof config.focus == "string")
      focus = dom.querySelector(config.focus);
    else
      focus = content.querySelector("input") || content.querySelector("button");
  }
  return {
    dom,
    connect: () => {
      if (focus) {
        if ("select" in focus)
          focus.select();
        else if ("focus" in focus)
          focus.focus();
        focus = null;
      }
    }
  };
}
class OpenDialog {
  spec;
  resolve;
  tooltip;
  offset;
  constructor(spec, resolve, tooltip, offset) {
    this.spec = spec;
    this.resolve = resolve;
    this.tooltip = tooltip;
    this.offset = offset;
  }
}
const openDialog = /* @__PURE__ */ Transaction.Effect.define({ name: "openDialog" });
const closeDialog = /* @__PURE__ */ Transaction.Effect.define({ name: "closeDialog" });
const dialogs = /* @__PURE__ */ GardState.Field.define({
  name: "dialogs",
  create: () => [],
  update: (value, tr) => {
    for (let e of tr.effects) {
      if (e.is(openDialog))
        value = value.concat(e.value);
      else if (e.is(closeDialog))
        value = value.filter((d) => d != e.value);
    }
    for (let i = 0; i < value.length; i++) {
      let { closedBy } = value[i].spec;
      if (closedBy && closedBy(tr)) {
        value = value.slice(0, i).concat(value.slice(i + 1));
        i--;
      }
    }
    return value;
  },
  provide: (f) => Tooltip.show.deriveN((state) => {
    let tooltips = [];
    for (let d of state.field(f))
      if (d.tooltip)
        tooltips.push(d.tooltip);
    return tooltips;
  })
});
const renderDialogs = /* @__PURE__ */ Wordgard.Plugin.fromClass(class {
  active = [];
  elements = [];
  mustPosition = false;
  constructor(wg2) {
    this.positionDialogs = this.positionDialogs.bind(this);
    this.updateTo(wg2, wg2.state.field(dialogs));
    if (this.mustPosition)
      wg2.scheduleDOMRead(this.positionDialogs);
  }
  update(update) {
    let active = update.state.field(dialogs), changed = this.active != active;
    if (changed)
      this.updateTo(update.editor, active);
    if ((update.geometryChanged || changed) && this.mustPosition)
      update.editor.scheduleDOMRead(this.positionDialogs);
  }
  updateTo(wg2, active) {
    for (let i = 0; i < this.active.length; i++)
      if (!active.includes(this.active[i])) {
        let elt = this.elements[i], dialog = this.active[i];
        if (elt)
          elt.remove();
        dialog.resolve(null);
      }
    this.mustPosition = false;
    this.elements = active.map((dialog, i) => {
      if (dialog.tooltip)
        return null;
      this.mustPosition = true;
      let panel;
      let found = this.active.indexOf(dialog);
      if (found > -1) {
        panel = this.elements[found];
      } else {
        let { dom, connect } = createDialog(wg2, dialog);
        dom.classList.add("wg-free-dialog");
        wg2.dom.appendChild(dom);
        connect();
        panel = dom;
      }
      panel.style.zIndex = String(500 + i);
      return panel;
    });
    this.active = active;
  }
  positionDialogs(wg2) {
    let sizes = this.elements.map((e) => e && e.getBoundingClientRect());
    let editor = wg2.dom.getBoundingClientRect();
    let windowWidth = wg2.win.innerWidth, windowHeight = wg2.win.innerHeight;
    let midX = (Math.max(0, editor.left) + Math.min(windowWidth, editor.right)) / 2;
    let midY = (Math.max(0, editor.top) + Math.min(windowHeight, editor.bottom)) / 2;
    let ltr = wg2.state.textLTR;
    wg2.scheduleDOMWrite(() => {
      for (let i = 0; i < sizes.length; i++) {
        let size = sizes[i];
        if (!size)
          continue;
        let { offset } = this.active[i];
        let baseX, baseY;
        if (offset) {
          baseY = editor.top + offset.y;
          baseX = ltr ? editor.left + offset.x : editor.right - offset.x - size.width;
        } else {
          baseX = midX - size.width / 2;
          baseY = midY - size.height / 2;
        }
        if (baseX < 0)
          baseX = 0;
        else if (baseX + size.width > windowWidth && size.width < windowWidth)
          baseX = windowWidth - size.width;
        if (baseY < 0)
          baseY = 0;
        else if (baseY + size.height > windowHeight && size.height < windowHeight)
          baseY = windowHeight - size.height;
        let elt = this.elements[i];
        elt.style.left = baseX + "px";
        elt.style.top = baseY + "px";
      }
    });
  }
  destroy() {
    for (let elt of this.elements)
      if (elt)
        elt.remove();
    for (let dialog of this.active)
      dialog.resolve(null);
  }
}, (plugin) => plugin.eventHandler("scroll", (event, wg2, val) => {
  if (val.mustPosition)
    wg2.scheduleDOMRead(val.positionDialogs);
}));
const PositioningHint = /* @__PURE__ */ (function(PositioningHint2) {
  let currentHint = null;
  function runWith(hint, run) {
    let prev = currentHint;
    currentHint = hint;
    try {
      return run();
    } finally {
      currentHint = prev;
    }
  }
  PositioningHint2.runWith = runWith;
  function get() {
    return currentHint ? currentHint() : null;
  }
  PositioningHint2.get = get;
  return PositioningHint2;
})({});
const inputRule = /* @__PURE__ */ GardState.Facet.define({ name: "inputRule" });
const appender = /* @__PURE__ */ Transaction.appender.of(applyInputRules);
class InputRule {
  expr;
  apply;
  extension;
  lookahead;
  inCode;
  constructor(expr, apply, spec) {
    this.expr = expr;
    this.apply = apply;
    this.lookahead = spec.lookahead;
    this.inCode = !!spec.inCode;
    this.extension = [inputRule.of(this), appender];
  }
  static define(spec) {
    return new InputRule(ensureAnchor(spec.expr), typeof spec.apply == "string" ? applyString(spec.apply) : spec.apply, spec);
  }
  static wrapping(expr, tag, empty = false) {
    return InputRule.define({
      expr,
      apply: (state, match) => {
        let wrapper = typeof tag == "function" ? tag(match) : tag;
        let { from, to } = match[0];
        let changes = [{ from: from.pos, to: to.pos, fit: [] }];
        let range = findWrappable(from, from, wrapper);
        if (!range)
          return null;
        changes.push(wrapBlockRange(range, wrapper));
        return autoJoinBlocks(state, {
          changes: { merge: changes },
          annotations: history.isolate.of(true)
        });
      },
      lookahead: empty ? /^$/ : void 0
    });
  }
  static textblockType(expr, tag, empty = false) {
    return InputRule.define({
      expr,
      apply: (state, match) => {
        let { from, to } = match[0];
        let block = typeof tag == "function" ? tag(match) : tag;
        let outer = from.parent.parent;
        if (!outer || !state.schema.canContain(outer.type, block.type))
          return null;
        return {
          changes: [{ from: from.pos - 1, to: to.pos, insert: [state.schema.withMarksFrom(from.parent.tag, block)] }],
          annotations: history.isolate.of(true)
        };
      },
      lookahead: empty ? /^$/ : void 0
    });
  }
  toString() {
    return `InputRule(${this.expr})`;
  }
}
InputRule = /* @__PURE__ */ (function(InputRule2) {
  InputRule2.emDash = InputRule2.define({ expr: /--$/, apply: "—" });
  InputRule2.ellipsis = InputRule2.define({ expr: /\.\.\.$/, apply: "…" });
  InputRule2.openDoubleQuote = InputRule2.define({ expr: new RegExp(`(?<=^|[\\s\\{\\[\\(\\<'"\\u2018\\u201C])"$`), apply: "“" });
  InputRule2.closeDoubleQuote = InputRule2.define({ expr: /"$/, apply: "”" });
  InputRule2.openSingleQuote = InputRule2.define({ expr: new RegExp(`(?<=^|[\\s\\{\\[\\(\\<'"\\u2018\\u201C])'$`), apply: "‘" });
  InputRule2.closeSingleQuote = InputRule2.define({ expr: /'$/, apply: "’" });
  InputRule2.smartQuotes = [InputRule2.openDoubleQuote, InputRule2.closeDoubleQuote, InputRule2.openSingleQuote, InputRule2.closeSingleQuote];
  return InputRule2;
})(InputRule);
function ensureAnchor(regexp) {
  let needsIndex = regexp.hasIndices === false, needsAnchor = !/\$$/.test(regexp.source);
  if (!needsIndex && !needsAnchor)
    return regexp;
  return new RegExp(needsAnchor ? "(?:" + regexp.source + ")$" : regexp.source, regexp.flags + (needsIndex ? "d" : ""));
}
function applyString(text) {
  return (state, match) => {
    let { from, to } = match[0];
    return {
      changes: { from: from.pos, to: to.pos, insert: text ? [Leaf.text(text, from.marks(to))] : void 0 },
      annotations: history.isolate.of(true)
    };
  };
}
function getGroupIndices(match) {
  if (match.indices)
    return match.indices;
  let result = [[0, match[0].length]];
  for (let i = 1, pos = 0; i < match.length; i++) {
    let found = match[i] ? match[0].indexOf(match[i], pos) : -1;
    result.push(found < 0 ? void 0 : [found, pos = found + match[i].length]);
  }
  return result;
}
function applyInputRules(trs, state) {
  let typed = -1;
  for (let i = trs.length - 1; i >= 0; i--) {
    if (trs[i].isUserEvent("input.type")) {
      for (let j = i + 1; j < trs.length; j++)
        if (trs[j].selection)
          return null;
      typed = i;
      break;
    }
  }
  if (typed < 0)
    return null;
  let cursor = state.sel.head, block = cursor.textblockParent;
  if (!block)
    return null;
  let map = state.textblockMap(block);
  let curIndex = map.toIndex(cursor.pos), textBefore = map.text.slice(0, curIndex), textAfter;
  rules: for (let rule of state.facet(inputRule)) {
    if (!rule.inCode && block.type.hasRole(Node.Role.Code))
      continue;
    let match = rule.expr.exec(textBefore);
    if (!match || rule.lookahead && !rule.lookahead.test(textAfter ?? (textAfter = map.text.slice(curIndex))))
      continue;
    let indices = getGroupIndices(match);
    let docMatch = [], parent = -1;
    for (let i = 0; i < match.length; i++) {
      let text = match[i];
      if (text == null) {
        docMatch.push(null);
      } else {
        let is = indices[i];
        let from = state.doc.resolve(map.fromIndex(is[0]));
        let to = state.doc.resolve(map.fromIndex(is[1]));
        if (parent < 0)
          parent = from.parent.before;
        if (parent != from.parent.before || parent != to.parent.before)
          continue rules;
        if (!rule.inCode && from.parent.type.hasRole(Node.Role.Code))
          continue rules;
        docMatch.push({ from, to, text });
      }
    }
    let spec = rule.apply(state, docMatch);
    if (spec)
      return spec;
  }
  return null;
}
function blockDoc() {
  return GardState.schemaElement.of(Doc);
}
function selectionInType(tag) {
  return (state) => {
    let { sel } = state, block = sel.head.textblockParent;
    return !!block && block.start == sel.anchor.textblockParent?.start && block.tag.eq(tag);
  };
}
function paragraph() {
  return [GardState.schemaElement.of(Paragraph), paragraph.button, paragraph.keyBinding];
}
paragraph = /* @__PURE__ */ (function(paragraph2) {
  paragraph2.keyBinding = KeyBinding.of({
    key: "Ctrl-Shift-0",
    description: phrases.ref("paragraph"),
    group: KeyBinding.Group.Block,
    run: Command.bind(setTextblockType, Paragraph)
  });
  paragraph2.button = Menu.Button.define({
    run: Command.bind(setTextblockType, Paragraph),
    active: selectionInType(Paragraph),
    label: phrases.ref("paragraph"),
    enable: (s) => !s.readOnly,
    parent: Menu.Submenu.textblockStyle,
    rank: 10
  });
  return paragraph2;
})(paragraph);
function heading() {
  return [
    GardState.schemaElement.of(Heading),
    heading.button1,
    heading.button2,
    heading.button3,
    heading.keyBindings,
    heading.createOnHash
  ];
}
heading = /* @__PURE__ */ (function(heading2) {
  heading2.keyBindings = [
    KeyBinding.of({
      key: "Ctrl-Shift-1",
      run: Command.bind(setTextblockType, Heading.of(1)),
      description: phrases.ref("heading_1"),
      group: KeyBinding.Group.Block
    }),
    KeyBinding.of({
      key: "Ctrl-Shift-2",
      run: Command.bind(setTextblockType, Heading.of(2)),
      description: phrases.ref("heading_2"),
      group: KeyBinding.Group.Block
    }),
    KeyBinding.of({
      key: "Ctrl-Shift-3",
      run: Command.bind(setTextblockType, Heading.of(3)),
      description: phrases.ref("heading_3"),
      group: KeyBinding.Group.Block
    }),
    KeyBinding.of({
      key: "Ctrl-Shift-4",
      run: Command.bind(setTextblockType, Heading.of(4)),
      description: phrases.ref("heading_4"),
      group: KeyBinding.Group.Block
    }),
    KeyBinding.of({
      key: "Ctrl-Shift-5",
      run: Command.bind(setTextblockType, Heading.of(5)),
      description: phrases.ref("heading_5"),
      group: KeyBinding.Group.Block
    }),
    KeyBinding.of({
      key: "Ctrl-Shift-6",
      run: Command.bind(setTextblockType, Heading.of(6)),
      description: phrases.ref("heading_6"),
      group: KeyBinding.Group.Block
    })
  ];
  heading2.button1 = Menu.Button.define({
    run: Command.bind(setTextblockType, Heading.of(1)),
    active: selectionInType(Heading.of(1)),
    label: phrases.ref("heading_1"),
    enable: (s) => !s.readOnly,
    parent: Menu.Submenu.textblockStyle,
    rank: 50
  });
  heading2.button2 = Menu.Button.define({
    run: Command.bind(setTextblockType, Heading.of(2)),
    active: selectionInType(Heading.of(2)),
    label: phrases.ref("heading_2"),
    enable: (s) => !s.readOnly,
    parent: Menu.Submenu.textblockStyle,
    rank: 51
  });
  heading2.button3 = Menu.Button.define({
    run: Command.bind(setTextblockType, Heading.of(3)),
    active: selectionInType(Heading.of(3)),
    label: phrases.ref("heading_3"),
    enable: (s) => !s.readOnly,
    parent: Menu.Submenu.textblockStyle,
    rank: 52
  });
  heading2.createOnHash = InputRule.textblockType(/^(#{1,6}) $/, (m) => Heading.of(m[1].to.pos - m[1].from.pos), true);
  return heading2;
})(heading);
function strong() {
  return [GardState.schemaElement.of(Strong), strong.button, strong.keyBinding];
}
strong = /* @__PURE__ */ (function(strong2) {
  strong2.keyBinding = KeyBinding.of({
    key: "Mod-b",
    run: Command.bind(toggleMark, Strong),
    description: phrases.ref("toggle_strong"),
    group: KeyBinding.Group.Inline
  });
  strong2.button = Menu.Button.toggleMark({
    mark: Strong,
    parent: Menu.Group.inline,
    rank: 10,
    description: phrases.ref("toggle_strong"),
    label: {
      icon: "M51 81c13 0 21-7 21-18 0-8-6-14-14-15v0a14 14 0 0 0 12-13c0-9-7-15-19-15H24V81zM37 29h11c6 0 10 3 10 8 0 5-4 8-11 8H37V29zm0 42V54h11c8 0 12 3 12 9 0 6-4 9-11 9H37z"
    }
  });
  return strong2;
})(strong);
function emphasis() {
  return [GardState.schemaElement.of(Emphasis), emphasis.button, emphasis.keyBinding];
}
emphasis = /* @__PURE__ */ (function(emphasis2) {
  emphasis2.keyBinding = KeyBinding.of({
    key: "Mod-i",
    run: Command.bind(toggleMark, Emphasis),
    description: phrases.ref("toggle_em"),
    group: KeyBinding.Group.Inline
  });
  emphasis2.button = Menu.Button.toggleMark({
    mark: Emphasis,
    parent: Menu.Group.inline,
    rank: 15,
    description: phrases.ref("toggle_em"),
    label: {
      icon: "M50 73 60 28c1-4 2-4 8-5l1-3H45l-1 3c7 1 7 1 6 5L41 73c-1 4-2 4-8 5l-1 3h24l1-3c-7-1-7-1-7-5z"
    }
  });
  return emphasis2;
})(emphasis);
function toggleLink(wg2) {
  if (wg2.state.readOnly)
    return false;
  let open = Dialog.get(wg2, toggleLink);
  if (open) {
    open.close();
    return true;
  }
  let { selection, doc: doc2 } = wg2.state;
  if (selection.empty)
    return false;
  let remove2 = [];
  for (let { from, to } of selection.ranges)
    doc2.iterate(from, to, (node, pos) => {
      let has = Link.isInSet(node.marks);
      if (has)
        remove2.push({ from: pos, to: pos + node.length, remove: has });
    });
  if (remove2.length) {
    wg2.dispatch({ changes: remove2, userEvent: "mark.remove" });
  } else {
    let oldFocus = wg2.root.activeElement;
    Dialog.show(wg2, {
      key: toggleLink,
      label: phrases.get(wg2.state, "link_target"),
      input: { type: "text", name: "url" },
      submitLabel: phrases.get(wg2.state, "create_link"),
      class: "wg-link-dialog",
      focus: true,
      closedBy: (tr) => !!tr.selection,
      tooltip: { pos: wg2.state.selection.from }
    }).result.then((form) => {
      if (oldFocus && wg2.dom.ownerDocument.contains(oldFocus))
        oldFocus.focus();
      else
        wg2.focus();
      let url = form && form.elements.namedItem("url")?.value;
      if (url)
        wg2.dispatch({
          changes: wg2.state.selection.ranges.map((r) => ({ from: r.from, to: r.to, add: Link.of(url) })),
          userEvent: "mark.add"
        });
    });
  }
  return true;
}
function computeLinkTooltip(state) {
  if (!state.selection.isCursor)
    return null;
  let { head } = state.sel, before = head.nodeBefore, link2 = before && Link.isInSet(before.marks);
  if (!link2 || head.matchingParent((plot) => state.isAtom(plot.type)))
    return null;
  let start = head.pos - before.length, end = head.pos, siblings = head.parent.content;
  for (let index = head.index - 1; index > 0 && link2.isInSet(siblings[index - 1].marks); )
    start -= siblings[--index].length;
  for (let index = head.index; index < siblings.length && link2.isInSet(siblings[index].marks); )
    end += siblings[index++].length;
  return {
    pos: start,
    end,
    above: false,
    create: () => renderLinkTooltip(link2.value)
  };
}
const closeLinkTooltip = /* @__PURE__ */ Transaction.Effect.define({ name: "closeLinkTooltip" });
const linkTooltipField = /* @__PURE__ */ GardState.Field.define({
  name: "linkTooltip",
  create: computeLinkTooltip,
  update(value, tr) {
    if (tr.effects.some((e) => e.is(closeLinkTooltip)))
      return null;
    let sel = tr.selection;
    if (!tr.docChanged && (!sel || value && sel.isCursor && sel.head >= value.pos && sel.head <= value.end))
      return value;
    return computeLinkTooltip(tr.state);
  },
  provide: (f) => Tooltip.show.from(f)
});
function renderLinkTooltip(target) {
  let dom = document.createElement("wg-link-tooltip");
  let link2 = dom.appendChild(document.createElement("a"));
  link2.href = target;
  link2.textContent = target;
  return { dom };
}
const linkTooltipTheme = /* @__PURE__ */ Wordgard.styles({
  "wg-link-tooltip": {
    maxWidth: "30em",
    fontSize: "90%",
    textOverflow: "ellipsis",
    whiteSpace: "pre",
    overflow: "hidden",
    borderRadius: "3px",
    padding: "2px 5px",
    marginTop: "1px",
    "& a": {
      textDecoration: "none",
      color: "inherit"
    }
  }
});
function link() {
  return [GardState.schemaElement.of(Link), link.button, link.keyBinding, link.tooltip, link.pasteOver];
}
link = /* @__PURE__ */ (function(link_1) {
  link_1.keyBinding = KeyBinding.of({
    key: "Mod-k",
    run: toggleLink,
    description: phrases.ref("create_link"),
    group: KeyBinding.Group.Inline
  });
  link_1.button = Menu.Button.define({
    run: toggleLink,
    active(state) {
      let { selection, doc: doc2 } = state, found = false;
      if (!selection.empty)
        for (let { from, to } of selection.ranges)
          doc2.iterate(from, to, (node) => {
            if (found)
              return false;
            if (Link.isInSet(node.marks))
              found = true;
          });
      return found;
    },
    enable(state) {
      return !state.readOnly && !state.selection.empty;
    },
    label: {
      icon: "M29 41 21 49a19 19 0 1 0 27 27l11-11A19 19 0 0 0 54 34L50 38a6 6 0 0 0-1 1 13 13 0 0 1 5 22L43 72a12 12 0 1 1-18-18l5-5a25 25 0 0 1-1-8zM41 29A19 19 0 0 0 46 59l5-5a13 13 0 0 1-6-21L57 22a12 12 0 1 1 18 18l-5 5c1 3 1 5 1 8l9-9a19 19 0 1 0-27-27z"
    },
    description: phrases.ref("create_link"),
    parent: Menu.Group.inline,
    rank: 50
  });
  link_1.tooltip = [
    linkTooltipField,
    GardState.prec.low(KeyBinding.of({
      key: "Escape",
      run: (wg2) => {
        if (!wg2.state.field(linkTooltipField))
          return false;
        wg2.dispatch({ effects: closeLinkTooltip.of(null) });
        return true;
      }
    })),
    linkTooltipTheme
  ];
  link_1.pasteOver = Wordgard.pasteHandler.of((wg2, event, slice, html, text) => {
    let { selection } = wg2.state;
    if (selection.empty || !/^(https?|mailto|xmpp|data):[^ ]+$/.test(text))
      return false;
    let link2 = Link.of(text);
    let changes = ChangeSet.create(wg2.state.doc, { from: selection.from, to: selection.to, add: link2 });
    if (changes.empty)
      return false;
    wg2.dispatch({
      changes,
      userEvent: "paste.link",
      scrollIntoView: true
    });
    return true;
  });
  return link;
})(link);
function lineBreak() {
  return GardState.schemaElement.of(LineBreak);
}
function basicMarks() {
  return [strong(), emphasis(), link()];
}
function basicSchema() {
  return [blockDoc(), basicMarks(), paragraph(), heading(), lineBreak()];
}
const small = Decoration.Range.wrapper("span", { attributes: { class: "small" } });
const ranges = Decoration.Range.set([[small, 1, 3], [small, 9, 11]]);
const wg = Wordgard.create({
  parent: document.querySelector("#editor"),
  doc: "<p>**bold</p><p>**</p>",
  config: [basicSchema(), Decoration.Range.source.of(() => ranges)]
});
function posAtRightEdge(paragraph2) {
  const { right, top: top2, bottom } = paragraph2.getBoundingClientRect();
  try {
    return wg.posAtCoords({ x: right - 1, y: (top2 + bottom) / 2 }).pos;
  } catch (error) {
    return error;
  }
}
const [first, second] = wg.contentDOM.children;
document.querySelector("#actual").textContent = `**bold: ${posAtRightEdge(first)}
**: ${posAtRightEdge(second)}`;
