let lis = document.querySelectorAll("li");
lis.forEach((li,index)=>{
    li.addEventListener("click", ()=>{
        lis.forEach((i)=>{
            i.classList.remove("ativo");
            i.classList.remove("cont.ativo");
        })
        li.classList.add("ativo");
        let conts = document.querySelectorAll(".cont");
        conts.forEach((cont) =>{
            cont.style.display ='none';
        })
        conts[index].style.display ='block';
    })    
})

