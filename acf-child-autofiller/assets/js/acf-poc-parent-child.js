(function(){
  var DEBUG = false;
  function log(){ if(DEBUG) console.log.apply(console, ['[ACFDPC]'].concat([].slice.call(arguments))); }

  function waitForACF(cb, tries){
    var t = setInterval(function(){
      var ready = !!(window.jQuery && window.acf && typeof acf.getField==='function' && window.ACFDPC && ACFDPC.mapping);
      if (ready){ clearInterval(t); cb(); }
      else if ((tries=(tries||60)-1)<=0){ clearInterval(t); }
    }, 500);
  }

  function getSearchInput($wrap){
    var $ = jQuery;
    return $wrap.find(
      '.acf-relationship .filter.-search input,' +
      '.acf-relationship .filters .-search input,' +
      '.acf-relationship .filter.-search input'
    ).first();
  }

  function triggerRelationshipFetch(childField, term){
    var $ = jQuery, $wrap = $(childField.$el), $input = getSearchInput($wrap);
    if(!$input.length) return;
    $input.trigger('focus');
    $input.val(' ').trigger('input').trigger('keyup').trigger('change');
    setTimeout(function(){
      $input.val((term||'')+' ').trigger('input').trigger('keyup').trigger('change');
      setTimeout(function(){
        $input.val(term||'').trigger('input').trigger('keyup').trigger('change');
      }, 40);
    }, 40);
  }

  function clearRelationship(field){
    var $ = jQuery, $wrap = $(field.$el);
    try { field.val([]); if(field.render) field.render(); } catch(e){}
    $wrap.find('.values .acf-rel-item .-remove, .values .acf-rel-item .remove').each(function(){ jQuery(this).trigger('click'); });
    $wrap.find('.acf-relationship .list').html('');
  }

  function setTextField(field, val){
    try { field.val(val); if(field.render) field.render(); } catch(e){}
  }

  function readSelectionFromDOM(field){
    var $ = jQuery, $el = $(field.$el);
    var $item = $el.find('.acf-relationship .values .acf-rel-item').first();
    if ($item.length) return { id: parseInt($item.attr('data-id'),10)||0, label: ($item.text().trim()||'') };
    var $hidden = $el.find('input[type=hidden][name^="acf["]');
    if ($hidden.length){
      var raw = $hidden.val(); if (raw){ var m = String(raw).match(/\d+/); if (m) return { id: parseInt(m[0],10)||0, label:'' }; }
    }
    return { id:0, label:'' };
  }

  function readLabelFromDOM(field){
    return jQuery(field.$el).find('.acf-relationship .values .acf-rel-item').first().text().trim() || '';
  }

  function getIdsFromRelationship(key){
    var f = acf.getField(key);
    if (!f) return [];
    var v = f.val();
    if (Array.isArray(v)) return v.map(function(n){ return parseInt(n,10)||0; }).filter(Boolean);
    if (v) return [parseInt(v,10)||0].filter(Boolean);
    var sel = readSelectionFromDOM(f);
    return sel.id ? [sel.id] : [];
  }

  function isTrueFalseChecked(key){
    var f = acf.getField(key);
    if (!f) return false;
    var v = f.val();
    return !!(v === 1 || v === '1' || v === true);
  }

  function ajaxGetName(id, meta){
    return jQuery.post(ACFDPC.ajax, { action:'acfdpc_get_parent_info', nonce:ACFDPC.nonce, parent_id:id, meta:meta });
  }

  function debounce(fn, ms){
    var to=null; return function(){ var ctx=this,args=arguments; clearTimeout(to); to=setTimeout(function(){ fn.apply(ctx,args); }, ms); };
  }

  function bindGroup(group){
    var parentKey = group.listen;
    var parent    = acf.getField(parentKey);
    if(!parent) return;

    var mem = { id:0, name:'', ids:[] };

    function resolveParent(){
      var rawVal = parent.val();
      var id = Array.isArray(rawVal) ? (rawVal[0]||0) : (rawVal||0);
      var label = readLabelFromDOM(parent);
      if(!id){
        var dom = readSelectionFromDOM(parent);
        id    = dom.id    || id;
        label = dom.label || label;
      }
      return { id:id||0, label:label||'' };
    }

    function computeCompanyIds(){
      var list = [];
      if (mem.id) list.push(mem.id);

      var flagKey = group.sub_flag_key || '';
      var listKey = group.sub_list_key || '';

      if (flagKey && isTrueFalseChecked(flagKey) && listKey){
        var subs = getIdsFromRelationship(listKey);
        if (subs && subs.length) list = list.concat(subs);
      }
      var seen = {};
      return list.filter(function(n){ n=parseInt(n,10)||0; if(!n||seen[n]) return false; seen[n]=1; return true; });
    }

    function applyCompanyToChildren(companyName){
      (group.fill||[]).forEach(function(row){
        var f = acf.getField(row.acf_key);
        if(!f) return;

        if (f.get('type') === 'relationship'){
          clearRelationship(f);
          var $wrap  = jQuery(f.$el);
          var $input = getSearchInput($wrap);
          if ($input.length){
            $input.attr('placeholder', companyName ? ('Rechercher…') : 'Rechercher une personne…');
            $input.val('');
          }
          if (mem.ids.length){
            triggerRelationshipFetch(f, '');
          }
        } else {
          setTextField(f, companyName || '');
        }
      });
    }

    function onChange(){
      var sel = resolveParent();

      if(!sel.id){
        mem.id = 0; mem.name = ''; mem.ids = [];
        applyCompanyToChildren('');
        return;
      }

      var firstFill = (group.fill && group.fill[0]) ? group.fill[0] : null;
      var metaKey   = firstFill ? firstFill.with_parent_key : '';

      var needName = (sel.id !== mem.id);
      mem.id = sel.id;

      var afterName = function(){
        mem.ids = computeCompanyIds();
        applyCompanyToChildren(mem.name);
      };

      if (needName){
        ajaxGetName(sel.id, metaKey).done(function(res){
          mem.name = (res && res.ok && res.val) ? res.val : '';
          afterName();
        });
      } else {
        afterName();
      }
    }

    var onChangeDebounced = debounce(onChange, 120);

    setTimeout(onChange, 0);

    parent.on('change', onChangeDebounced);
    var $ = jQuery, $wrap = $(parent.$el);
    $wrap.on('click', '.acf-relationship .list .acf-rel-item', onChangeDebounced);
    $wrap.on('click', '.acf-relationship .values .acf-rel-item .-remove, .acf-relationship .values .acf-rel-item .remove', onChangeDebounced);
    var valuesEl = $wrap.find('.acf-relationship .values')[0];
    if(valuesEl){
      var mo = new MutationObserver(function(){ onChangeDebounced(); });
      mo.observe(valuesEl, { childList:true, subtree:true });
    }

    if (group.sub_flag_key){
      var flagField = acf.getField(group.sub_flag_key);
      if (flagField) flagField.on('change', onChangeDebounced);
    }
    if (group.sub_list_key){
      var subField = acf.getField(group.sub_list_key);
      if (subField){
        subField.on('change', onChangeDebounced);
        var $s = jQuery(subField.$el).find('.acf-relationship .values')[0];
        if($s){
          var mo2 = new MutationObserver(function(){ onChangeDebounced(); });
          mo2.observe($s, { childList:true, subtree:true });
        }
      }
    }

    var passKeys = (group.pass||[]);
    acf.addFilter('relationship_ajax_data', function(data, field){
      var key = (field && field.get) ? field.get('key') : (data && data.field_key) || null;
      if (key && passKeys.indexOf(key)!==-1){
        data.company_ids = (mem.ids && mem.ids.length) ? mem.ids : [];
      }
      return data;
    });
    acf.addFilter('select2_ajax_data', function(data, args, $input, field){
      var key = (field && field.get) ? field.get('key') : (data && data.field_key) || null;
      if (key && passKeys.indexOf(key)!==-1){
        data.company_ids = (mem.ids && mem.ids.length) ? mem.ids : [];
      }
      return data;
    });
  }

  function init(){
    var mapping = ACFDPC.mapping || {};
    Object.keys(mapping).forEach(function(slug){ bindGroup(mapping[slug]); });
  }

  waitForACF(init);
})();
