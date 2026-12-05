export async function notifyAssignment(values:{to_email:string;to_name:string;task_title:string;project_name:string;due_date:string}){
 const service=import.meta.env.VITE_EMAILJS_SERVICE_ID,template=import.meta.env.VITE_EMAILJS_TEMPLATE_ID,key=import.meta.env.VITE_EMAILJS_PUBLIC_KEY;
 if(!service||!template||!key)return false;
 try{const response=await fetch("https://api.emailjs.com/api/v1.0/email/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({service_id:service,template_id:template,user_id:key,template_params:values})});return response.ok;}catch{return false;}
}
