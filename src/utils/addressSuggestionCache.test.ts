import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AddressSuggestionCache,normalizeAddressSearch,uniqueAddressSuggestions} from './addressSuggestionCache';
test('same visible name appears once across case, repeated spaces and Unicode width; distinct spellings stay separate',()=>{
 assert.deepEqual(uniqueAddressSuggestions(['Raipur','RAIPUR',' Raipur ','ＲＡＩＰＵＲ','Raipur  North','raipur north','Raigarh','',null]),['Raipur','Raipur  North','Raigarh']);
 const cache=new AddressSuggestionCache();cache.remember('cities','ra',['Raipur','RAIPUR'],100);
 assert.deepEqual(cache.lookup('cities','ra',101).items,['Raipur']);
});
test('backspace and retyping return cached results immediately; narrower previews still fetch',()=>{
 const c=new AddressSuggestionCache();c.remember('city:cg','ra',['Raipur','Raigarh'],100);
 assert.deepEqual(c.lookup('city:cg','ra',101),{items:['Raipur','Raigarh'],complete:true});
 assert.deepEqual(c.lookup('city:cg','raip',101),{items:['Raipur'],complete:false});
 assert.deepEqual(c.lookup('city:cg','raz',101),{items:[],complete:false});
 c.remember('city:cg','raip',['Raipur'],102);
 assert.equal(c.lookup('city:cg','raip',103).complete,true);
 assert.equal(c.lookup('city:cg','ra',103).complete,true);
});
test('state/city scopes never mix and expiry refreshes both positive and empty results',()=>{
 const c=new AddressSuggestionCache(1000);c.remember('area:cg:raipur','mo',['Mowa'],100);
 assert.deepEqual(c.lookup('area:cg:durg','mo',101),{items:[],complete:false});
 assert.deepEqual(c.lookup('area:cg:raipur','mo',1101),{items:[],complete:false});
 c.remember('area:cg:raipur','zz',[],100);assert.equal(c.lookup('area:cg:raipur','zz',101).complete,true);
 assert.equal(c.lookup('area:cg:raipur','zz',1101).complete,false);
 assert.equal(normalizeAddressSearch(' ＲＡＩＰＵＲ  North '),'raipur north');
});
