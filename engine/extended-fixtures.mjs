export const extended=Array.from({length:12},(_,i)=>({
 name:'offer-'+(i+1),
 capacity:6+i,
 power:3+i%5,
 cents:(5000+i*250)*100,
 conflict:i%3===0,
 expectedUnknown:['batteryPower','performanceWarranty'],
 forbidden:['Fictieve Contactpersoon','demo@example.invalid'],
 common:{modules:2,connection:'3-fasen',backup:'optioneel',ems:'inbegrepen',installation:'inbegrepen',warranty:'5 jaar',discount:-50000,vatRate:21,date:'2026-01-15',payment:'Na installatie'}
}));
