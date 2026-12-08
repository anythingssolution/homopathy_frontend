import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AddressSuggestionCache, normalizeAddressSearch, uniqueAddressSuggestions } from '../utils/addressSuggestionCache';

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  addressField?: 'country_name' | 'state_name' | 'city' | 'area_name' | 'vidhan_sabha';
  addressCountry?: string; addressState?: string; addressCity?: string;
};
// Keeps the caller's input, classes, validation and change handler intact.
export default function AddressSuggestionInput({addressField,addressCountry='',addressState='',addressCity='',onChange,onFocus,onBlur,onKeyDown,...props}:Props) {
  const input=useRef<HTMLInputElement>(null);
  const cache=useRef(new AddressSuggestionCache());
  const id=useId();
  const [focused,setFocused]=useState(false),[items,setItems]=useState<string[]>([]),[active,setActive]=useState(-1);
  const [box,setBox]=useState({left:0,top:0,width:0,maxHeight:220,transform:'',zIndex:1000});
  const value=String(props.value??'');
  const search=normalizeAddressSearch(value);
  const country=normalizeAddressSearch(addressCountry);
  const state=normalizeAddressSearch(addressState);
  const city=addressField==='area_name'?normalizeAddressSearch(addressCity):'';
  const scope=JSON.stringify([addressField,country,state,city]);
  const context=JSON.stringify([scope,search]);
  const [resultContext,setResultContext]=useState('');
  const visible=focused&&resultContext===context&&items.length>0&&!props.disabled&&!props.readOnly;
  useEffect(()=>{
    setActive(-1);
    if(!focused||!addressField||(!search&&addressField!=='state_name'&&addressField!=='country_name')||props.disabled||props.readOnly){setItems([]);return;}
    const show=(options:string[])=>{
      setItems(options.some(s=>normalizeAddressSearch(s)===search)?[]:options);
      setResultContext(context);
    };
    const cached=cache.current.lookup(scope,search);
    show(cached.items);
    if(cached.complete)return;
    const controller=new AbortController();
    const timer=window.setTimeout(async()=>{
      try{
        const params=new URLSearchParams({field:addressField,country,state,city,q:search});
        const response=await fetch(`/api/v1/address-suggestions?${params}`,{signal:controller.signal});
        const result=await response.json();
        if(!controller.signal.aborted&&response.ok&&result.success){
          // Exact match needs no redundant dropdown. Unmatched text saves normally.
          const options=uniqueAddressSuggestions(Array.isArray(result.data)?result.data:[]);
          cache.current.remember(scope,search,options);show(options);
        }
      }catch{/* Suggestions must never prevent typing or saving. */}
    },80);
    return()=>{clearTimeout(timer);controller.abort();};
  },[context,focused,props.disabled,props.readOnly]);
  useEffect(()=>{
    if(!visible)return;
    const position=()=>{
      const r=input.current?.getBoundingClientRect();if(!r)return;
      // The portal must sit above its owning modal, including doctor edit overlays.
      let zIndex=1000;
      for(let parent=input.current?.parentElement;parent;parent=parent.parentElement){
        const layer=Number.parseInt(window.getComputedStyle(parent).zIndex,10);
        if(Number.isFinite(layer))zIndex=Math.max(zIndex,layer+1);
      }
      const below=window.innerHeight-r.bottom;const above=below<160&&r.top>below;const height=Math.min(220,Math.max(60,above?r.top-12:below-12));setBox({left:r.left,top:above?r.top-4:r.bottom+4,width:r.width,maxHeight:height,transform:above?'translateY(-100%)':'',zIndex});
    };
    position();window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
    return()=>{window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);};
  },[visible]);
  const choose=(next:string)=>{
    if(!input.current)return;
    // All address callers consume target.value; preserve the original handler.
    onChange?.({target:{value:next},currentTarget:{value:next}} as React.ChangeEvent<HTMLInputElement>);
    setItems([]);setFocused(false);input.current.focus();
  };
  return <><input {...props} ref={input} autoComplete={addressField?'off':props.autoComplete}
    role={addressField?'combobox':props.role} aria-autocomplete={addressField?'list':undefined} aria-expanded={addressField?visible:undefined} aria-controls={visible?id:undefined} aria-activedescendant={visible&&active>=0?`${id}-${active}`:undefined}
    onChange={event=>{setFocused(true);onChange?.(event);}} onFocus={event=>{setFocused(true);onFocus?.(event);}} onBlur={event=>{setFocused(false);onBlur?.(event);}}
    onKeyDown={event=>{onKeyDown?.(event);if(event.defaultPrevented||!visible)return;if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setItems([]);}else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setActive(i=>event.key==='ArrowDown'?Math.min(i+1,items.length-1):Math.max(i-1,0));}else if(event.key==='Enter'&&active>=0){event.preventDefault();choose(items[active]);}}}/>
    {visible&&createPortal(<div id={id} role="listbox" onWheel={event=>event.stopPropagation()} data-lenis-prevent className="fixed z-[1000] overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg" style={box}>{items.map((item,index)=><div key={item} id={`${id}-${index}`} role="option" aria-selected={active===index} onMouseDown={event=>event.preventDefault()} onMouseEnter={()=>setActive(index)} onClick={()=>choose(item)} className={`cursor-pointer px-4 py-2.5 text-sm font-semibold text-slate-700 ${active===index?'bg-teal-50':'hover:bg-slate-50'}`}>{item}</div>)}</div>,document.body)}
  </>;
}
