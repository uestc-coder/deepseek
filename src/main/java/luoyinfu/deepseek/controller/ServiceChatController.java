package luoyinfu.deepseek.controller;


import lombok.RequiredArgsConstructor;
import luoyinfu.deepseek.constant.TypeContant;
import luoyinfu.deepseek.repository.ChatHistoryRepository;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Flux;

import java.util.List;

@RequiredArgsConstructor
@RestController
@RequestMapping("/ai/service")
public class ServiceChatController {


    private final ChatClient serviceChatClient;


    private final ChatHistoryRepository chatHistoryRepository;


    @RequestMapping("/{type}")
    public List<String> getChatHistory(@PathVariable String type){
        return chatHistoryRepository.getIdsByType(type);
    }


    @GetMapping("/chat")
    public Flux<String> chat(@RequestParam String prompt, @RequestParam String conversationId) {

        chatHistoryRepository.save(TypeContant.SERVICE_TYPE, conversationId);

        return serviceChatClient.prompt().user(prompt)
                .advisors(s->s.param(ChatMemory.CONVERSATION_ID, conversationId)).stream().content();

    }

}
